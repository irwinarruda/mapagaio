import { expect, test } from "vitest";
import { readClientAddress } from "~/server/shared/http/utils/client-address";

test.each([
  [{ "cf-connecting-ip": "203.0.113.7" }, "203.0.113.7"],
  [
    { "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.1" },
    "203.0.113.7",
  ],
  [{ "x-forwarded-for": "10.0.0.1, 203.0.113.7" }, "203.0.113.7"],
  [{ "x-forwarded-for": "2001:DB8:0:1:aaaa::1" }, "2001:db8:0:1"],
  [{ "x-forwarded-for": "2001:db8::1" }, "2001:db8:0:0"],
  [{ "x-forwarded-for": "x".repeat(500) }, "x".repeat(64)],
  [{}, "unknown"],
])("%j is the visitor %s", (headers, address) => {
  const request = new Request("http://pino.test/", { headers });
  expect(readClientAddress(request)).toBe(address);
});
