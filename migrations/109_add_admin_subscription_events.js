module.exports = {
  id: "109_add_admin_subscription_events",
  async up(client) {
    await client.query(`
      CREATE TABLE IF NOT EXISTS admin_subscription_events (
        id uuid PRIMARY KEY,
        user_id uuid REFERENCES users(id) ON DELETE CASCADE,
        action text NOT NULL CHECK (action IN ('grant', 'revoke', 'reset_themes')),
        months integer,
        previous_expires_at timestamptz,
        new_expires_at timestamptz,
        themes_reset integer,
        actor text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_admin_subscription_events_user_recent
        ON admin_subscription_events (user_id, created_at DESC, id DESC);
    `);
  },
};
