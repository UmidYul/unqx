const fs = require("node:fs");
const path = require("node:path");
const { normalizeSafeNextPath } = require("../../src/utils/safe-next-path");

describe("login next guard", () => {
  test("keeps local paths", () => {
    expect(normalizeSafeNextPath("/profile?tab=slugs#top")).toBe("/profile?tab=slugs#top");
  });

  test.each([
    undefined,
    "",
    "profile",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/..//evil.example",
    "/.//evil.example",
    "/%2e%2e//evil.example",
  ])("replaces %j with the fallback", (value) => {
    expect(normalizeSafeNextPath(value)).toBe("/profile");
  });

  test("login page sanitizes its next parameter", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "src", "routes", "pages", "public.js"), "utf-8");

    expect(source).toContain('next: normalizeSafeNextPath(req.query.next, "/profile")');
  });
});
