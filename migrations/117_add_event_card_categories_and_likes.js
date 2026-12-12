module.exports = {
  id: "117_add_event_card_categories_and_likes",
  async up(client) {
    await client.query(`
      ALTER TABLE unqx_event_card_releases
        ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'general'
          CHECK (category IN ('named', 'general', 'permanent', 'seasonal'));

      CREATE INDEX IF NOT EXISTS unqx_event_card_releases_category_idx
        ON unqx_event_card_releases (category, created_at DESC, id DESC);

      CREATE TABLE IF NOT EXISTS unqx_event_card_release_likes (
        release_id varchar(64) NOT NULL REFERENCES unqx_event_card_releases(id) ON DELETE CASCADE,
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        PRIMARY KEY (release_id, user_id)
      );

      CREATE INDEX IF NOT EXISTS unqx_event_card_release_likes_user_idx
        ON unqx_event_card_release_likes (user_id);
    `);
  },
};
