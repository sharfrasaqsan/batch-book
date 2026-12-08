import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  extractCollegeSlugFromHost,
  isReservedSubdomain,
} from "./tenant-domain.ts";
import { CreateCollegeSchema } from "./platform.ts";

describe("Tenant Subdomain Extraction", () => {
  it("extracts valid college slug on localhost:3000", () => {
    assert.equal(
      extractCollegeSlugFromHost("smartacademy.localhost:3000", "localhost:3000"),
      "smartacademy"
    );
    assert.equal(
      extractCollegeSlugFromHost("BRIGHT-FUTURE.LOCALHOST:3000", "localhost:3000"),
      "bright-future"
    );
  });

  it("extracts valid college slug on a production domain", () => {
    assert.equal(
      extractCollegeSlugFromHost("smartacademy.example.com", "example.com"),
      "smartacademy"
    );
  });

  it("returns null for root domain, www, multi-level subdomains, or unrelated hosts", () => {
    assert.equal(extractCollegeSlugFromHost("localhost:3000", "localhost:3000"), null);
    assert.equal(extractCollegeSlugFromHost("www.localhost:3000", "localhost:3000"), null);
    assert.equal(
      extractCollegeSlugFromHost("owner.smartacademy.localhost:3000", "localhost:3000"),
      null
    );
    assert.equal(extractCollegeSlugFromHost("127.0.0.1:3000", "localhost:3000"), null);
    assert.equal(extractCollegeSlugFromHost("my-app.vercel.app", "example.com"), null);
    assert.equal(extractCollegeSlugFromHost("smartacademy.localhost:3000", ""), null);
  });

  it("rejects reserved system subdomains", () => {
    assert.equal(isReservedSubdomain("admin"), true);
    assert.equal(isReservedSubdomain("platform"), true);
    assert.equal(isReservedSubdomain("owner"), true);
    assert.equal(isReservedSubdomain("teacher"), true);
    assert.equal(extractCollegeSlugFromHost("admin.localhost:3000", "localhost:3000"), null);
    assert.equal(extractCollegeSlugFromHost("platform.localhost:3000", "localhost:3000"), null);
  });

  it("blocks reserved slugs in CreateCollegeSchema", () => {
    const res = CreateCollegeSchema.safeParse({
      name: "Admin College",
      slug: "admin",
      ownerFullName: "Test Owner",
      ownerEmail: "owner@example.com",
    });
    assert.equal(res.success, false);
  });
});
