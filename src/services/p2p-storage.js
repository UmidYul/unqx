const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { Client } = require("pg");
const { env } = require("../config/env");
const migrations = [
  require.resolve("../../migrations/110_add_p2p_market"),
  require.resolve("../../migrations/111_add_p2p_cancellation_and_history"),
].map((file) => ({
  ...require(file),
  checksum: createHash("sha256").update(readFileSync(file)).digest("hex"),
}));

async function prepareP2pStorage() {
  const client = new Client({ connectionString: env.DATABASE_URL, connectionTimeoutMillis: 3500 });
  try {
    await client.connect();
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '1500ms'");
    await client.query("SET LOCAL statement_timeout = '5000ms'");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["unqx_schema_migrations"]);
    const { rows } = await client.query(
      "SELECT id, checksum FROM schema_migrations WHERE id = ANY($1::text[])",
      [["109_add_admin_subscription_events", ...migrations.map((migration) => migration.id)]],
    );
    const applied = new Map(rows.map((row) => [row.id, row.checksum]));
    if (!applied.has("109_add_admin_subscription_events") && !applied.has(migrations[0].id)) {
      throw new Error("P2P migration requires the previous site migrations");
    }
    for (const migration of migrations) {
      if (applied.has(migration.id)) {
        if (applied.get(migration.id) !== migration.checksum) throw new Error("P2P migration checksum mismatch");
        continue;
      }
      await migration.up(client);
      await client.query("INSERT INTO schema_migrations (id, checksum) VALUES ($1, $2)", [migration.id, migration.checksum]);
    }
    await client.query("COMMIT");
  } finally {
    await client.end();
  }
}

module.exports = { prepareP2pStorage };
