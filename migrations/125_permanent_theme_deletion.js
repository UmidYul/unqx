module.exports = {
  id: "125_permanent_theme_deletion",
  async up(client) {
    // Built-in presets live in the application. Keep only their retired keys so a
    // new release or a stale client cannot silently put them back in the catalog.
    await client.query(`
      CREATE TABLE IF NOT EXISTS unqx_deleted_themes (
        theme_key text PRIMARY KEY CHECK (theme_key <> 'default_dark'),
        deleted_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE OR REPLACE FUNCTION unqx_check_card_theme() RETURNS trigger
      LANGUAGE plpgsql AS $$
      DECLARE
        key text := CASE NEW.theme::text WHEN 'royal_ivory' THEN 'sage_luxe' ELSE NEW.theme::text END;
      BEGIN
        IF key <> 'default_dark' THEN
          -- Serialize only saves choosing this theme with its deletion, including mobile clients.
          PERFORM pg_advisory_xact_lock_shared(hashtext('unqx.card.theme'), hashtext(key));
          IF EXISTS (SELECT FROM unqx_deleted_themes WHERE theme_key = key) THEN
            NEW.theme := 'default_dark';
            NEW.custom_color := NULL;
          END IF;
        END IF;
        RETURN NEW;
      END $$;

      DROP TRIGGER IF EXISTS unqx_check_card_theme ON profile_cards;
      CREATE TRIGGER unqx_check_card_theme BEFORE INSERT OR UPDATE OF theme ON profile_cards
        FOR EACH ROW EXECUTE FUNCTION unqx_check_card_theme();
    `);
  },
};
