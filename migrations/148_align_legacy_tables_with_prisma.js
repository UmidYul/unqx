// Older migrations key several tables by telegram_id (or other columns) that the Prisma
// models no longer fill, so inserts fail on a database built from migrations/.
// Every step is skipped where the database already has the change. No rows are modified.

// NOT NULL columns without a default that are absent from the Prisma models.
const LEGACY_COLUMNS = [
  ["bracelet_orders", "contact"],
  ["drop_waitlist", "telegram_id"],
  ["payment_cards", "number"],
  ["payment_cards", "name"],
  ["purchases", "telegram_id"],
  ["referrals", "referrer_telegram_id"],
  ["referrals", "referred_telegram_id"],
  ["score_history", "telegram_id"],
  ["slug_requests", "telegram_id"],
  ["slug_requests", "contact"],
  ["unq_scores", "telegram_id"],
  ["verification_requests", "telegram_id"],
];

// Only the telegram_id foreign keys cascaded user deletion to these tables.
const USER_COLUMNS = [
  ["drop_waitlist", "user_id"],
  ["purchases", "user_id"],
  ["referrals", "referrer_id"],
  ["referrals", "referred_id"],
  ["score_history", "user_id"],
  ["slug_requests", "user_id"],
  ["unq_scores", "user_id"],
  ["verification_requests", "user_id"],
];

async function exists(client, sql, params = []) {
  const { rows } = await client.query(sql, params);
  return rows.length > 0;
}

// True when ON CONFLICT (columns) has an index to use. `columns` must be sorted.
function hasUniqueIndex(client, table, columns) {
  return exists(
    client,
    `SELECT 1
       FROM pg_index i
      WHERE i.indrelid = $1::regclass
        AND i.indisunique AND i.indisvalid AND i.indpred IS NULL AND i.indexprs IS NULL
        AND (SELECT array_agg(a.attname::text ORDER BY a.attname::text COLLATE "C")
               FROM pg_attribute a
              WHERE a.attrelid = i.indrelid AND a.attnum = ANY (i.indkey)) = $2::text[]`,
    [table, columns],
  );
}

module.exports = {
  id: "148_align_legacy_tables_with_prisma",
  async up(client) {
    // unq_scores is keyed by telegram_id: that key has to go before the column can be nullable.
    const { rows: oldKey } = await client.query(`
      SELECT c.conname
        FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
       WHERE c.conrelid = 'unq_scores'::regclass AND c.contype = 'p' AND a.attname = 'telegram_id'
    `);
    if (oldKey.length) {
      await client.query(`ALTER TABLE unq_scores DROP CONSTRAINT "${oldKey[0].conname}"`);
      await client.query("CREATE UNIQUE INDEX IF NOT EXISTS unq_scores_telegram_id_key ON unq_scores (telegram_id)");
    }

    for (const [table, column] of LEGACY_COLUMNS) {
      const isRequired = await exists(
        client,
        `SELECT 1 FROM pg_attribute
          WHERE attrelid = to_regclass($1) AND attname = $2 AND attnotnull AND NOT attisdropped`,
        [table, column],
      );
      if (isRequired) {
        await client.query(`ALTER TABLE ${table} ALTER COLUMN ${column} DROP NOT NULL`);
      }
    }

    // The model's id is user_id. Rows without one keep the table on a unique index only.
    const hasPrimaryKey = await exists(
      client,
      "SELECT 1 FROM pg_constraint WHERE conrelid = 'unq_scores'::regclass AND contype = 'p'",
    );
    if (!hasPrimaryKey && !(await exists(client, "SELECT 1 FROM unq_scores WHERE user_id IS NULL LIMIT 1"))) {
      await client.query("ALTER TABLE unq_scores ADD PRIMARY KEY (user_id)");
    }

    // Score upserts fail without these, so duplicate rows must stop the migration.
    if (!(await hasUniqueIndex(client, "unq_scores", ["user_id"]))) {
      await client.query("CREATE UNIQUE INDEX unq_scores_user_id_key ON unq_scores (user_id)");
    }
    if (!(await hasUniqueIndex(client, "score_history", ["recorded_at", "user_id"]))) {
      await client.query(
        "CREATE UNIQUE INDEX score_history_user_id_recorded_at_key ON score_history (user_id, recorded_at)",
      );
    }

    // These replace guarantees the telegram_id indexes gave. Writes work without them,
    // so existing duplicates are reported and left alone.
    for (const [table, columns] of [
      ["drop_waitlist", ["drop_id", "user_id"]],
      ["referrals", ["referred_id"]],
    ]) {
      if (await hasUniqueIndex(client, table, columns)) continue;
      const list = columns.join(", ");
      const filled = columns.map((column) => `${column} IS NOT NULL`).join(" AND ");
      if (await exists(client, `SELECT 1 FROM ${table} WHERE ${filled} GROUP BY ${list} HAVING count(*) > 1 LIMIT 1`)) {
        console.warn(`[migrate] ${table} has duplicate (${list}) rows: unique index not created`);
        continue;
      }
      await client.query(`CREATE UNIQUE INDEX ${table}_${columns.join("_")}_key ON ${table} (${list})`);
    }

    // NOT VALID: new rows are checked and deletes cascade, existing rows are not scanned.
    for (const [table, column] of USER_COLUMNS) {
      const hasForeignKey = await exists(
        client,
        `SELECT 1
           FROM pg_constraint c
           JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
          WHERE c.conrelid = $1::regclass AND c.contype = 'f'
            AND c.confrelid = 'users'::regclass AND a.attname = $2`,
        [table, column],
      );
      if (!hasForeignKey) {
        await client.query(
          `ALTER TABLE ${table} ADD CONSTRAINT ${table}_${column}_fkey
             FOREIGN KEY (${column}) REFERENCES users(id) ON DELETE CASCADE NOT VALID`,
        );
      }
    }
  },
};
