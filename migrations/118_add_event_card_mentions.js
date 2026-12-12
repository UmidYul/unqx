module.exports = {
  id: "118_add_event_card_mentions",
  async up(client) {
    await client.query(`
      ALTER TABLE unqx_event_card_releases
        ADD COLUMN IF NOT EXISTS mention_name varchar(120) NOT NULL DEFAULT '',
        ADD COLUMN IF NOT EXISTS mention_url varchar(2048) NOT NULL DEFAULT '';
    `);
  },
};
