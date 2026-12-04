module.exports = {
  id: "112_add_event_card_catalogue_fields",
  async up(client) {
    await client.query(`
      ALTER TABLE unqx_event_card_releases
        ADD COLUMN IF NOT EXISTS public_id varchar(40) CHECK (public_id ~ '^[A-Z0-9][A-Z0-9_-]{0,39}$'),
        ADD COLUMN IF NOT EXISTS price_uzs integer NOT NULL DEFAULT 200000 CHECK (price_uzs > 0);

      CREATE UNIQUE INDEX IF NOT EXISTS unqx_event_card_releases_public_id_uidx
        ON unqx_event_card_releases (public_id);
    `);
  },
};
