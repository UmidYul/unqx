const { ensureAdminSubscriptionStorage } = require("../../src/services/admin-subscription-storage");

function createPool({ ready = false, fail = false } = {}) {
  const check = () => ({ rows: [{ ready }] });
  const client = {
    release: vi.fn(),
    query: vi.fn(async sql => {
      if (sql.includes("to_regclass")) return check();
      if (sql.includes("CREATE TABLE")) {
        if (fail) {
          fail = false;
          throw new Error("Database denied schema initialization");
        }
        ready = true;
      }
    }),
  };
  const pool = { query: vi.fn(async () => check()), connect: vi.fn(async () => client) };
  return { client, pool };
}

test("existing subscription storage needs no schema changes", async () => {
  const { pool } = createPool({ ready: true });
  await ensureAdminSubscriptionStorage(pool);
  expect(pool.connect).not.toHaveBeenCalled();
});

test("concurrent requests prepare the missing table once before reading subscriptions", async () => {
  const { client, pool } = createPool();
  await Promise.all([ensureAdminSubscriptionStorage(pool), ensureAdminSubscriptionStorage(pool)]);
  expect(pool.connect).toHaveBeenCalledTimes(1);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining("CREATE TABLE IF NOT EXISTS admin_subscription_events"));
  expect(client.query).toHaveBeenCalledWith("COMMIT");
  expect(client.release).toHaveBeenCalledTimes(1);
});

test("a failed initialization is rolled back and can be retried", async () => {
  const { client, pool } = createPool({ fail: true });
  await expect(ensureAdminSubscriptionStorage(pool)).rejects.toThrow("Database denied");
  expect(client.query).toHaveBeenCalledWith("ROLLBACK");
  await expect(ensureAdminSubscriptionStorage(pool)).resolves.toBeUndefined();
  expect(client.release).toHaveBeenCalledTimes(2);
});
