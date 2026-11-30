module.exports = {
  id: "107_align_profile_card_owner_constraint",
  async up(client) {
    await client.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1
          FROM pg_attribute
          WHERE attrelid = 'profile_cards'::regclass
            AND attname = 'owner_telegram_id'
            AND NOT attisdropped
        ) THEN
          ALTER TABLE profile_cards ALTER COLUMN owner_telegram_id DROP NOT NULL;
        END IF;
      END $$;
    `);

    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS profile_cards_owner_id_key
        ON profile_cards (owner_id);
    `);
  },
};
