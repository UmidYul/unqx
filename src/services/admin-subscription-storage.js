const migration = require("../../migrations/109_add_admin_subscription_events");

const initialization = new WeakMap();
const migrationLock = "unqx_schema_migrations";

async function hasSubscriptionTable(client) {
  const { rows: [row] } = await client.query(`
    SELECT to_regclass('admin_subscription_events') IS NOT NULL AS ready
  `);
  return row.ready;
}

async function prepareStorage(pool) {
  if (await hasSubscriptionTable(pool)) return;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '5s'");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [migrationLock]);
    if (!await hasSubscriptionTable(client)) {
      await migration.up(client);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

function ensureAdminSubscriptionStorage(pool) {
  if (!initialization.has(pool)) {
    const prepare = prepareStorage(pool).catch(error => {
      initialization.delete(pool);
      throw error;
    });
    initialization.set(pool, prepare);
  }
  return initialization.get(pool);
}

module.exports = { ensureAdminSubscriptionStorage };
