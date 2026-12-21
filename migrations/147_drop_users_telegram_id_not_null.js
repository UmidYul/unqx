module.exports = {
  id: "147_drop_users_telegram_id_not_null",
  async up(client) {
    await client.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1
          FROM pg_attribute
          WHERE attrelid = 'users'::regclass
            AND attname = 'telegram_id'
            AND NOT attisdropped
        ) THEN
          ALTER TABLE users ALTER COLUMN telegram_id DROP NOT NULL;
        END IF;
      END $$;
    `);
  },
};
