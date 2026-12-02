module.exports = {
  id: "108_add_cabinet_notifications",
  async up(client) {
    await client.query(`
      ALTER TABLE notifications ADD COLUMN IF NOT EXISTS event_key text;
      CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_user_event
        ON notifications (user_id, event_key);
      CREATE INDEX IF NOT EXISTS idx_notifications_user_recent
        ON notifications (user_id, created_at DESC, id DESC);

      CREATE TABLE IF NOT EXISTS notification_broadcasts (
        id uuid PRIMARY KEY,
        title varchar(120) NOT NULL,
        body varchar(1000) NOT NULL,
        target varchar(20) NOT NULL DEFAULT '',
        plan varchar(20) NOT NULL,
        account_status varchar(20) NOT NULL,
        revision integer NOT NULL DEFAULT 1,
        created_by varchar(190) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        sent_at timestamptz,
        recipient_count integer
      );
    `);
  },
};
