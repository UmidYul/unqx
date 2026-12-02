const fs = require("node:fs");
const path = require("node:path");
const ejs = require("ejs");
const { getStaffNavigation, resolveStaffTab } = require("../../src/services/admin-navigation");

describe("staff login isolation", () => {
  test("staff login pages keep roles isolated and manager logout stays in manager realm", async () => {
    const authSource = fs.readFileSync(path.join(process.cwd(), "src", "middleware", "auth.js"), "utf-8")
      .replace(/\r\n/g, "\n");
    const adminPagesSource = fs.readFileSync(path.join(process.cwd(), "src", "routes", "pages", "admin.js"), "utf-8")
      .replace(/\r\n/g, "\n");
    expect(authSource).toContain("const admin = getAdminSession(req);");
    expect(authSource).toContain('if (!admin || admin.role !== "manager") {');

    expect(adminPagesSource).toContain('if (getStaffRole(adminSession) === "admin")');
    expect(adminPagesSource).toContain('if (getStaffRole(adminSession) === "manager")');
    expect(adminPagesSource).not.toContain('await require("../../middleware/auth").logoutUserSession(req);');

    const layout = path.join(process.cwd(), "src", "views", "partials", "admin-layout-start.ejs");
    const managerHtml = await ejs.renderFile(layout, { adminSession: { role: "manager" }, csrfToken: "test", getStaffNavigation });
    const adminHtml = await ejs.renderFile(layout, { adminSession: { role: "admin" }, csrfToken: "test", getStaffNavigation });
    expect(managerHtml).toContain('action="/manager/logout"');
    expect(managerHtml).not.toContain("?tab=broadcasts");
    expect(adminHtml).toContain('action="/admin/logout"');
    expect(adminHtml).toContain("?tab=broadcasts");
  });

  test("the repaired admin routes are reachable without expanding manager access", () => {
    for (const tab of ["themes", "advertisements", "activity", "directory", "event-cards"]) {
      expect(resolveStaffTab("admin", tab)).toBe(tab);
      expect(resolveStaffTab("manager", tab)).toBe("users");
    }
  });
});
