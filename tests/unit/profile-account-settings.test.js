const {
  applyProfileSettingsSessionUser,
  buildProfileSettingsUserPayload,
  resolveProfileSettingsLoginUpdate,
} = require("../../src/services/profile-account-settings");

describe("profile account settings", () => {
  test("user without login can save a valid free login", async () => {
    const result = await resolveProfileSettingsLoginUpdate({
      viewerUserId: "user_1",
      currentLogin: "",
      requestedLogin: "  New.Login  ",
      hasRequestedLogin: true,
      findUserByLogin: async () => null,
    });

    expect(result).toEqual({
      shouldUpdate: true,
      login: "new.login",
    });
  });

  test("user with existing login can replace it through profile settings", async () => {
    const result = await resolveProfileSettingsLoginUpdate({
      viewerUserId: "user_1",
      currentLogin: "locked_login",
      requestedLogin: "another_login",
      hasRequestedLogin: true,
      findUserByLogin: async () => null,
    });

    expect(result).toEqual({
      shouldUpdate: true,
      login: "another_login",
    });
  });

  test("keeping the same login is treated as a no-op", async () => {
    const result = await resolveProfileSettingsLoginUpdate({
      viewerUserId: "user_1",
      currentLogin: "same_login",
      requestedLogin: "same_login",
      hasRequestedLogin: true,
      findUserByLogin: async () => ({ id: "user_1" }),
    });

    expect(result).toEqual({
      shouldUpdate: false,
      login: "same_login",
    });
  });

  test("invalid login is rejected", async () => {
    await expect(
      resolveProfileSettingsLoginUpdate({
        viewerUserId: "user_1",
        currentLogin: "",
        requestedLogin: "inv lid",
        hasRequestedLogin: true,
        findUserByLogin: async () => null,
      }),
    ).rejects.toMatchObject({
      code: "LOGIN_INVALID",
      message: "Логин может содержать только латиницу, цифры и символы . _ -",
    });
  });

  test("taken login is rejected", async () => {
    await expect(
      resolveProfileSettingsLoginUpdate({
        viewerUserId: "user_1",
        currentLogin: "",
        requestedLogin: "busy_login",
        hasRequestedLogin: true,
        findUserByLogin: async () => ({ id: "user_2" }),
      }),
    ).rejects.toMatchObject({
      code: "LOGIN_TAKEN",
      message: "Этот логин уже занят",
    });
  });

  test("successful save payload includes login and session payload is updated", () => {
    const updatedUser = {
      login: "new_login",
      telegramUsername: "ali_support",
      displayName: "Ali",
      city: "Tashkent",
      notificationsEnabled: true,
      showInDirectory: false,
    };

    expect(buildProfileSettingsUserPayload(updatedUser)).toMatchObject({
      login: "new_login",
      username: "new_login",
      telegramUsername: "ali_support",
      displayName: "Ali",
      city: "Tashkent",
      notificationsEnabled: true,
      showInDirectory: false,
    });

    expect(
      applyProfileSettingsSessionUser(
        {
          userId: "user_1",
          login: null,
          displayName: "Old Name",
          city: null,
          username: "ali",
          telegramUsername: null,
        },
        updatedUser,
      ),
    ).toMatchObject({
      userId: "user_1",
      login: "new_login",
      displayName: "Ali",
      city: "Tashkent",
      username: "new_login",
      telegramUsername: "ali_support",
    });
  });
});

describe("profile directory visibility", () => {
  const express = require("express");
  const request = require("supertest");
  const { env } = require("../../src/config/env");
  const { prisma } = require("../../src/db/prisma");
  const { profileApiRouter } = require("../../src/routes/api/profile");
  const { findUnique, update } = prisma.user;
  const csrfToken = "s".repeat(32);
  const account = { id: "aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa", status: "active", showInDirectory: true };
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    req.session = { csrfToken, user: { userId: account.id } };
    next();
  });
  app.use("/api/profile", profileApiRouter);
  const patch = (path, data) => request(app).patch("/api/profile/settings" + path)
    .set("Origin", env.APP_URL).set("X-CSRF-Token", csrfToken).send(data);

  beforeEach(() => {
    prisma.user.findUnique = async () => account;
    prisma.user.update = vi.fn(async ({ data }) => data);
  });
  afterEach(() => {
    prisma.user.findUnique = findUnique;
    prisma.user.update = update;
  });

  test("only saves a boolean for the signed-in account", async () => {
    await patch("/directory", { showInDirectory: "false" }).expect(400);
    await patch("/directory", { userId: "other", displayName: "Ignored", showInDirectory: false })
      .expect(200, { showInDirectory: false });
    expect(prisma.user.update).toHaveBeenCalledTimes(1);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: account.id }, data: { showInDirectory: false }, select: { showInDirectory: true },
    });
  });

  test("saving personal details does not overwrite a separate visibility change", async () => {
    await patch("", { city: "Ташкент", displayName: "Амир" }).expect(200);
    expect(prisma.user.update.mock.calls[0][0].data).not.toHaveProperty("showInDirectory");
  });
});
