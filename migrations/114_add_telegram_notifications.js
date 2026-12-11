module.exports = {
  id: "114_add_telegram_notifications",
  async up(client) {
    await client.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_notifications_linked_at timestamptz;

      CREATE TABLE IF NOT EXISTS telegram_notification_outbox (
        notification_id uuid PRIMARY KEY REFERENCES notifications(id) ON DELETE CASCADE,
        chat_id varchar(40) NOT NULL,
        linked_at timestamptz NOT NULL,
        dedupe_key text UNIQUE,
        created_at timestamptz NOT NULL DEFAULT now(),
        available_at timestamptz DEFAULT now(),
        attempts smallint NOT NULL DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS idx_telegram_outbox_available
        ON telegram_notification_outbox (available_at, notification_id)
        WHERE available_at IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_telegram_outbox_created
        ON telegram_notification_outbox (created_at);
    `);
  },
};
