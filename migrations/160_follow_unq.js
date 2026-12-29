module.exports = {
  id: "160_follow_unq",
  async up(client) {
    await client.query(`
      -- Pin the first published owner. Transferring a handle must not transfer an audience.
      CREATE TABLE unqx_official_follow_target (
        singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
        owner_id uuid REFERENCES users(id) ON DELETE SET NULL
      );

      CREATE FUNCTION unqx_follow_official() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        INSERT INTO user_follows (follower_id, followee_id)
        SELECT NEW.id, owner_id FROM unqx_official_follow_target
        WHERE owner_id <> NEW.id
        ON CONFLICT (follower_id, followee_id) DO NOTHING;
        RETURN NEW;
      END $$;
      CREATE TRIGGER unqx_follow_on_signup AFTER INSERT ON users
        FOR EACH ROW EXECUTE FUNCTION unqx_follow_official();

      CREATE FUNCTION unqx_follow_existing_accounts() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        INSERT INTO user_follows (follower_id, followee_id)
        SELECT id, NEW.owner_id FROM users WHERE id <> NEW.owner_id
        ON CONFLICT (follower_id, followee_id) DO NOTHING;
        RETURN NEW;
      END $$;
      CREATE TRIGGER unqx_follow_on_first_publication AFTER INSERT ON unqx_official_follow_target
        FOR EACH ROW EXECUTE FUNCTION unqx_follow_existing_accounts();

      -- Fresh installations may not have the official card yet.
      CREATE FUNCTION unqx_register_official_owner() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        INSERT INTO unqx_official_follow_target (owner_id) VALUES (NEW.owner_id)
        ON CONFLICT DO NOTHING;
        RETURN NEW;
      END $$;
      CREATE TRIGGER unqx_register_official AFTER INSERT OR UPDATE OF full_slug, owner_id, status ON slugs
        FOR EACH ROW WHEN (NEW.full_slug = 'UNQ' AND NEW.owner_id IS NOT NULL
          AND NEW.status IN ('active', 'approved', 'private', 'paused'))
        EXECUTE FUNCTION unqx_register_official_owner();

      INSERT INTO unqx_official_follow_target (owner_id)
      SELECT owner_id FROM slugs WHERE full_slug = 'UNQ' AND owner_id IS NOT NULL
        AND status IN ('active', 'approved', 'private', 'paused')
      ON CONFLICT DO NOTHING;
    `);
  },
};
