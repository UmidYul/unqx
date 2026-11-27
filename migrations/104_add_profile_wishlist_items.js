module.exports = {
  id: "104_add_profile_wishlist_items",
  async up(db) {
    await db.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS profile_wishlist_items (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title varchar(140) NOT NULL,
        description varchar(600) NOT NULL DEFAULT '',
        price_usd numeric(12, 2) NOT NULL CHECK (price_usd >= 0),
        action_label varchar(48) NOT NULL DEFAULT 'Подарить',
        contact_url varchar(2048) NOT NULL,
        sort_order integer NOT NULL DEFAULT 0,
        is_visible boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await db.$executeRawUnsafe("CREATE INDEX IF NOT EXISTS profile_wishlist_items_owner_sort_idx ON profile_wishlist_items(owner_id, is_visible, sort_order, created_at)");
  },
};
