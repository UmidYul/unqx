module.exports = {
  id: "115_add_seasonal_card_themes",
  async up(client) {
    await client.query(`
      CREATE TABLE IF NOT EXISTS seasonal_themes (
        theme_key text PRIMARY KEY,
        active boolean NOT NULL DEFAULT false
      );

      CREATE TABLE IF NOT EXISTS profile_seasonal_themes (
        owner_id uuid PRIMARY KEY REFERENCES profile_cards(owner_id) ON DELETE CASCADE,
        theme_key text NOT NULL REFERENCES seasonal_themes(theme_key) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_profile_seasonal_themes_key
        ON profile_seasonal_themes (theme_key);

      INSERT INTO seasonal_themes (theme_key, active) VALUES ('winter_2027', true)
      ON CONFLICT (theme_key) DO NOTHING;
    `);
  },
};
