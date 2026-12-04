module.exports = {
  id: "113_standardize_event_card_public_ids",
  async up(client) {
    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conrelid = 'unqx_event_card_releases'::regclass
            AND conname = 'unqx_event_card_public_id_format'
        ) THEN
          LOCK TABLE unqx_event_card_releases IN SHARE ROW EXCLUSIVE MODE;

          WITH pending AS (
            SELECT id, ROW_NUMBER() OVER (ORDER BY created_at, id) AS position
            FROM unqx_event_card_releases
            WHERE public_id IS NULL OR public_id !~ '^UQXC-[0-9]{5}$' OR public_id = 'UQXC-00000'
          ),
          available AS (
            SELECT code, ROW_NUMBER() OVER (ORDER BY number) AS position
            FROM generate_series(1, 99999) AS series(number)
            CROSS JOIN LATERAL (SELECT 'UQXC-' || LPAD(number::text, 5, '0') AS code) AS codes
            WHERE NOT EXISTS (SELECT 1 FROM unqx_event_card_releases WHERE public_id = code)
            ORDER BY number
            LIMIT (SELECT COUNT(*) FROM pending)
          )
          UPDATE unqx_event_card_releases AS card
          SET public_id = available.code
          FROM pending JOIN available USING (position)
          WHERE card.id = pending.id;

          ALTER TABLE unqx_event_card_releases ADD CONSTRAINT unqx_event_card_public_id_format
            CHECK (public_id IS NOT NULL AND public_id ~ '^UQXC-[0-9]{5}$' AND public_id <> 'UQXC-00000');
        END IF;
      END;
      $$;
    `);
  },
};
