module.exports = {
  id: "161_telegram_order_operator",
  async up(client) {
    await client.query(`
      CREATE TABLE IF NOT EXISTS telegram_order_operator (
        singleton BOOLEAN PRIMARY KEY DEFAULT true CHECK (singleton),
        chat_id TEXT,
        username TEXT,
        token_hash TEXT,
        expires_at TIMESTAMPTZ,
        linked_at TIMESTAMPTZ
      )
    `);
  },
};
