module.exports = {
  id: "155_theme_access",
  async up(client) {
    await client.query(`
      CREATE TABLE unqx_theme_access (
        theme_key text PRIMARY KEY CHECK (theme_key NOT IN ('default_dark', 'royal_ivory')),
        restricted boolean NOT NULL,
        revision integer NOT NULL DEFAULT 1
      );
      CREATE TABLE unqx_theme_grants (
        theme_key text NOT NULL REFERENCES unqx_theme_access ON DELETE CASCADE,
        owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        PRIMARY KEY (theme_key, owner_id)
      );
      CREATE INDEX unqx_theme_grants_owner ON unqx_theme_grants(owner_id);
      INSERT INTO unqx_theme_access (theme_key, restricted) VALUES ('star_bolt', true);

      CREATE FUNCTION unqx_theme_allowed(key text, owner_uuid uuid) RETURNS boolean
      LANGUAGE sql STABLE AS $$
        SELECT NOT EXISTS (SELECT FROM unqx_theme_access a WHERE a.theme_key = key AND a.restricted)
          OR EXISTS (SELECT FROM unqx_theme_grants g WHERE g.theme_key = key AND g.owner_id = owner_uuid)
      $$;

      -- Use the same lock for deletion, access changes and card writes, including older clients.
      CREATE OR REPLACE FUNCTION unqx_check_card_theme() RETURNS trigger
      LANGUAGE plpgsql AS $$
      DECLARE
        key text := CASE NEW.theme::text WHEN 'royal_ivory' THEN 'sage_luxe' ELSE NEW.theme::text END;
      BEGIN
        IF key <> 'default_dark' THEN
          PERFORM pg_advisory_xact_lock_shared(hashtext('unqx.card.theme'), hashtext(key));
          IF EXISTS (SELECT FROM unqx_deleted_themes WHERE theme_key = key)
              OR NOT unqx_theme_allowed(key, NEW.owner_id) THEN
            NEW.theme := 'default_dark';
            NEW.custom_color := NULL;
          END IF;
        END IF;
        RETURN NEW;
      END $$;
      DROP TRIGGER unqx_check_card_theme ON profile_cards;
      CREATE TRIGGER unqx_check_card_theme BEFORE INSERT OR UPDATE OF theme, owner_id ON profile_cards
        FOR EACH ROW EXECUTE FUNCTION unqx_check_card_theme();

      CREATE FUNCTION unqx_check_seasonal_access() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        PERFORM pg_advisory_xact_lock_shared(hashtext('unqx.card.theme'), hashtext(NEW.theme_key));
        IF NOT unqx_theme_allowed(NEW.theme_key, NEW.owner_id) THEN RETURN NULL; END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER unqx_check_seasonal_access BEFORE INSERT OR UPDATE ON profile_seasonal_themes
        FOR EACH ROW EXECUTE FUNCTION unqx_check_seasonal_access();
    `);
  },
};
