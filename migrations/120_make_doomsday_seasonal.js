module.exports = {
  id: "120_make_doomsday_seasonal",
  async up(client) {
    // Never reopen an ended season or replace a user's existing seasonal choice.
    await client.query(`
      INSERT INTO seasonal_themes (theme_key, active) VALUES ('doomsday_2026', true)
      ON CONFLICT (theme_key) DO NOTHING
    `);
    await client.query(`
      WITH previous_cards AS (
        UPDATE profile_cards SET theme = 'default_dark'
        WHERE theme::text = 'doomsday_2026'
        RETURNING owner_id
      )
      INSERT INTO profile_seasonal_themes (owner_id, theme_key)
      SELECT previous_cards.owner_id, season.theme_key
      FROM previous_cards
      JOIN seasonal_themes season ON season.theme_key = 'doomsday_2026' AND season.active
      ON CONFLICT (owner_id) DO NOTHING
    `);
    await client.query(`
      UPDATE unqx_visual_style_labels SET is_active = false
      WHERE style_kind = 'theme' AND style_key = 'doomsday_2026' AND is_active
    `);
  },
};
