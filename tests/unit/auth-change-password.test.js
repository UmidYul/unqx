const express = require("express");
const request = require("supertest");
const bcrypt = require("bcryptjs");
const { prisma } = require("../../src/db/prisma");
const { authApiRouter } = require("../../src/routes/api/auth");

describe("account password change", () => {
  const app = express();
  const csrf = "a".repeat(32);
  app.use(express.json());
  app.use((req, res, next) => {
    req.sessionID = "current";
    req.session = { csrfToken: csrf };
    if (!req.get("x-guest")) req.session.user = { userId: "owner" };
    next();
  });
  app.use("/api/auth", authApiRouter);
  const change = () => request(app).post("/api/auth/change-password").set("x-csrf-token", csrf);
  const original = { find: prisma.user.findUnique, log: prisma.userActivityLog.create, transaction: prisma.$transaction };
  const tx = { user: { update: vi.fn() }, $executeRawUnsafe: vi.fn() };
  beforeEach(() => {
    prisma.user.findUnique = vi.fn(async ({ where }) => ({ id: where.id, status: "active" }));
    prisma.userActivityLog.create = vi.fn();
    prisma.$transaction = vi.fn(callback => callback(tx));
  });
  afterEach(() => {
    prisma.user.findUnique = original.find;
    prisma.userActivityLog.create = original.log;
    prisma.$transaction = original.transaction;
    vi.clearAllMocks();
  });

  test("only changes the session owner's password and expires other sessions", async () => {
    const newPassword = "new-test-password";
    await change().send({ userId: "other", newPassword }).expect(200, { ok: true });
    const { where, data } = tx.user.update.mock.calls[0][0];
    expect(where).toEqual({ id: "owner", status: "active" });
    expect(await bcrypt.compare(newPassword, data.passwordHash)).toBe(true);
    expect(data.resetPasswordToken).toBeNull();
    expect(tx.$executeRawUnsafe).toHaveBeenCalledWith(expect.stringContaining("DELETE FROM user_sessions"), "current", "owner");
  });

  test("requires an active account and CSRF protection", async () => {
    const body = { newPassword: "new-test-password" };
    await change().set("x-guest", "yes").send(body).expect(401);
    await change().set("x-csrf-token", "wrong").send(body).expect(403);
    await change().set("origin", "https://other.invalid").send(body).expect(403);
    prisma.user.findUnique.mockResolvedValueOnce({ id: "owner", status: "blocked" });
    await change().send(body).expect(401);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  test("rejects invalid values and mismatched legacy confirmation", async () => {
    for (const newPassword of ["short", 123456789, "я".repeat(37)]) {
      await change().send({ newPassword }).expect(400);
    }
    await change().send({ newPassword: "test-password", confirmPassword: "different" }).expect(400);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
