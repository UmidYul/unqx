module.exports = {
  id: "106_add_wishlist_likes_and_fulfillment",
  async up(client) {
    await client.query(`
      ALTER TABLE profile_wishlist_items
        ADD COLUMN IF NOT EXISTS is_fulfilled boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS fulfilled_by varchar(120) NOT NULL DEFAULT ''
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS profile_wishlist_item_likes (
        wishlist_item_id uuid NOT NULL REFERENCES profile_wishlist_items(id) ON DELETE CASCADE,
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (wishlist_item_id, user_id)
      )
    `);
    await client.query("CREATE INDEX IF NOT EXISTS profile_wishlist_item_likes_item_idx ON profile_wishlist_item_likes (wishlist_item_id, created_at DESC)");
  },
};
