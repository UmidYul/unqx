const { revokeSubscriptions } = require("../../src/services/admin-subscriptions");

const first = "00000000-0000-0000-0000-000000000001";
const second = "00000000-0000-0000-0000-000000000002";
const expiresAt = new Date("2099-01-01T12:00:00.000Z");
const items = [second, first].map((userId, index) => ({
  id: "00000000-0000-0000-0000-00000000001" + index,
  userId,
  expectedEnd: expiresAt.toISOString(),
}));

function fixture({ stale, replay } = {}) {
  const updated = [];
  const locked = [];
  const events = items.map(({ id, userId }) => ({
    id, userId, action: "revoke", actor: "admin", months: null, expiresAt, themesReset: 1,
  }));
  const tx = {
    $executeRaw: vi.fn(async (strings) => replay && strings[0].includes("INSERT INTO") ? 0 : 1),
    $queryRaw: vi.fn(async (strings, id) => {
      if (strings.join("").includes("FOR UPDATE")) {
        locked.push(id);
        return [{ id }];
      }
      return events.filter(event => event.id === id);
    }),
    user: {
      findUnique: vi.fn(async ({ where }) => ({
        status: "active", plan: "premium",
        subscriptionExpiresAt: where.id === stale ? new Date("2099-02-01T12:00:00.000Z") : expiresAt,
      })),
      update: vi.fn(async ({ where }) => { updated.push(where.id); }),
    },
  };
  let committed = [];
  const db = {
    $transaction: vi.fn(async handler => {
      const result = await handler(tx);
      committed = [...updated];
      return result;
    }),
  };
  return { db, tx, locked, committed: () => committed };
}

describe("batch subscription revocation", () => {
  test("revokes each subscription and resets themes in one transaction in stable user order", async () => {
    const { db, tx, locked, committed } = fixture();

    await expect(revokeSubscriptions(db, { items, actor: "admin" })).resolves.toEqual({ revoked: 2, themesReset: 2 });
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(locked).toEqual([first, second]);
    expect(committed()).toEqual([first, second]);
    expect(tx.user.update).toHaveBeenLastCalledWith({
      where: { id: second },
      data: { plan: "none", subscriptionExpiresAt: expect.any(Date) },
    });
  });

  test("rejects the whole batch if a selected subscription changed", async () => {
    const { db, tx, committed } = fixture({ stale: second });

    await expect(revokeSubscriptions(db, { items, actor: "admin" })).rejects.toMatchObject({ statusCode: 409 });
    expect(tx.user.update).toHaveBeenCalledTimes(1);
    expect(committed()).toEqual([]);
  });

  test("returns the saved result when the same batch is retried", async () => {
    const { db, tx, locked } = fixture({ replay: true });

    await expect(revokeSubscriptions(db, { items, actor: "admin" })).resolves.toEqual({ revoked: 2, themesReset: 2 });
    expect(locked).toEqual([]);
    expect(tx.user.update).not.toHaveBeenCalled();
  });
});
