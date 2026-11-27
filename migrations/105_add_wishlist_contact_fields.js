module.exports = {
  id: "105_add_wishlist_contact_fields",
  async up(client) {
    await client.query(`
      ALTER TABLE profile_wishlist_items
        ADD COLUMN IF NOT EXISTS contact_platform varchar(16) NOT NULL DEFAULT 'telegram',
        ADD COLUMN IF NOT EXISTS contact_username varchar(128) NOT NULL DEFAULT ''
    `);

    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conname = 'profile_wishlist_items_contact_platform_check'
        ) THEN
          ALTER TABLE profile_wishlist_items
            ADD CONSTRAINT profile_wishlist_items_contact_platform_check
            CHECK (contact_platform IN ('telegram', 'instagram'));
        END IF;
      END $$;
    `);
  },
};
