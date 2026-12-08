import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-border rounded-xl p-8 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
          404
        </p>
        <h1 className="text-2xl font-serif font-bold text-text-main mt-1">
          Page Not Found
        </h1>
        <p className="text-sm text-text-muted mt-2">
          The page you are looking for does not exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            href="/login"
            className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-medium hover:bg-primary-hover transition-colors"
          >
            Go to Sign In
          </Link>
        </div>
      </div>
    </main>
  );
}
