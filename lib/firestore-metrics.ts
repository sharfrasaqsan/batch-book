import { AsyncLocalStorage } from "async_hooks";
import type { Firestore } from "firebase-admin/firestore";

export interface FirestoreMetricsStore {
  route: string;
  reads: number;
  writes: number;
}

const metricsStorage = new AsyncLocalStorage<FirestoreMetricsStore>();

export function isMetricsEnabled(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.FIRESTORE_METRICS === "1";
}

export function recordFirestoreRead(count = 1): void {
  const store = metricsStorage.getStore();
  if (store) {
    store.reads += count;
  }
}

export function recordFirestoreWrite(count = 1): void {
  const store = metricsStorage.getStore();
  if (store) {
    store.writes += count;
  }
}

export async function runWithFirestoreMetrics<T>(
  route: string,
  fn: () => Promise<T>
): Promise<{ result: T; reads: number; writes: number }> {
  if (!isMetricsEnabled()) {
    const result = await fn();
    return { result, reads: 0, writes: 0 };
  }

  const store: FirestoreMetricsStore = { route, reads: 0, writes: 0 };
  const result = await metricsStorage.run(store, fn);
  console.log(
    `[FirestoreMetrics] ${store.route} | reads=${store.reads} | writes=${store.writes}`
  );
  return { result, reads: store.reads, writes: store.writes };
}

export function withFirestoreMetrics<TArgs extends any[], TResult>(
  route: string,
  handler: (...args: TArgs) => Promise<TResult>
): (...args: TArgs) => Promise<TResult> {
  return async (...args: TArgs) => {
    const { result } = await runWithFirestoreMetrics(route, () => handler(...args));
    return result;
  };
}

function wrapQueryOrRef(target: any): any {
  if (!target || typeof target !== "object") return target;

  return new Proxy(target, {
    get(obj, prop, receiver) {
      const val = Reflect.get(obj, prop, obj);
      if (typeof val !== "function") return val;

      if (prop === "get") {
        return async function (...args: any[]) {
          const snap = await val.apply(obj, args);
          if (snap && typeof snap.size === "number") {
            recordFirestoreRead(Math.max(1, snap.size));
          } else if (snap && typeof snap.data === "function") {
            // AggregateQuerySnapshot (count/sum) or DocumentSnapshot
            recordFirestoreRead(1);
          } else {
            recordFirestoreRead(1);
          }
          return snap;
        };
      }

      if (prop === "set" || prop === "update" || prop === "delete" || prop === "create" || prop === "add") {
        return async function (...args: any[]) {
          const res = await val.apply(obj, args);
          recordFirestoreWrite(1);
          return res;
        };
      }

      if (
        prop === "collection" ||
        prop === "doc" ||
        prop === "where" ||
        prop === "orderBy" ||
        prop === "limit" ||
        prop === "limitToLast" ||
        prop === "startAfter" ||
        prop === "startAt" ||
        prop === "endBefore" ||
        prop === "endAt" ||
        prop === "select" ||
        prop === "count" ||
        prop === "aggregate"
      ) {
        return function (...args: any[]) {
          const next = val.apply(obj, args);
          return wrapQueryOrRef(next);
        };
      }

      return val.bind(obj);
    },
  });
}

function wrapBatch(batch: any): any {
  let pendingWrites = 0;
  return new Proxy(batch, {
    get(obj, prop) {
      const val = Reflect.get(obj, prop, obj);
      if (typeof val !== "function") return val;

      if (prop === "set" || prop === "update" || prop === "delete" || prop === "create") {
        return function (...args: any[]) {
          pendingWrites += 1;
          return val.apply(obj, args);
        };
      }

      if (prop === "commit") {
        return async function (...args: any[]) {
          const res = await val.apply(obj, args);
          recordFirestoreWrite(pendingWrites);
          pendingWrites = 0;
          return res;
        };
      }

      return val.bind(obj);
    },
  });
}

function wrapTransaction(tx: any): any {
  let txWrites = 0;
  const wrappedTx = new Proxy(tx, {
    get(obj, prop) {
      const val = Reflect.get(obj, prop, obj);
      if (typeof val !== "function") return val;

      if (prop === "get") {
        return async function (...args: any[]) {
          const snap = await val.apply(obj, args);
          if (snap && typeof snap.size === "number") {
            recordFirestoreRead(Math.max(1, snap.size));
          } else {
            recordFirestoreRead(1);
          }
          return snap;
        };
      }

      if (prop === "set" || prop === "update" || prop === "delete" || prop === "create") {
        return function (...args: any[]) {
          txWrites += 1;
          return val.apply(obj, args);
        };
      }

      return val.bind(obj);
    },
  });
  return {
    wrappedTx,
    flushWrites: () => {
      if (txWrites > 0) recordFirestoreWrite(txWrites);
    },
  };
}

export function wrapFirestoreForMetrics(db: Firestore): Firestore {
  if (!isMetricsEnabled()) return db;

  return new Proxy(db, {
    get(obj, prop) {
      const val = Reflect.get(obj, prop, obj);
      if (typeof val !== "function") return val;

      if (prop === "collection" || prop === "doc" || prop === "collectionGroup") {
        return function (...args: any[]) {
          return wrapQueryOrRef(val.apply(obj, args));
        };
      }

      if (prop === "batch") {
        return function (...args: any[]) {
          return wrapBatch(val.apply(obj, args));
        };
      }

      if (prop === "runTransaction") {
        return async function (updateFn: (tx: any) => Promise<any>, ...rest: any[]) {
          let flush: (() => void) | null = null;
          const res = await val.call(
            obj,
            async (tx: any) => {
              const wrapped = wrapTransaction(tx);
              flush = wrapped.flushWrites;
              return updateFn(wrapped.wrappedTx);
            },
            ...rest
          );
          if (flush) (flush as () => void)();
          return res;
        };
      }

      return val.bind(obj);
    },
  });
}
