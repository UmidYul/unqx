const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { Client } = require("pg");
const { env } = require("../config/env");
const migration = require("../../migrations/110_add_p2p_market");

async function prepareP2pStorage() {
  const client = new Client({ connectionString: env.DATABASE_URL, connectionTimeoutMillis: 3500 });
  try {
    await client.connect();
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '1500ms'");
    await client.query("SET LOCAL statement_timeout = '5000ms'");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["unqx_schema_migrations"]);
    const checksum = createHash("sha256")
      .update(readFileSync(require.resolve("../../migrations/110_add_p2p_market")))
      .digest("hex");
    const { rows } = await client.query(
      "SELECT id, checksum FROM schema_migrations WHERE id = ANY($1::text[])",
      [["109_add_admin_subscription_events", migration.id]],
    );
    const applied = rows.find((row) => row.id === migration.id);
    if (applied && applied.checksum !== checksum) throw new Error("P2P migration checksum mismatch");
    if (!applied) {
      if (!rows.some((row) => row.id === "109_add_admin_subscription_events")) {
        throw new Error("P2P migration requires the previous site migrations");
      }
      await migration.up(client);
      await client.query("INSERT INTO schema_migrations (id, checksum) VALUES ($1, $2)", [migration.id, checksum]);
    }
    await client.query("COMMIT");
  } finally {
    await client.end();
  }
}

module.exports = { prepareP2pStorage };
