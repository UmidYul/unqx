// Keep only the keys from the production deletion registry. This also protects
// fresh installations and databases restored from before the admin deletions.
const retired = [
  "alpine_ski",
  "anime_blush",
  "aurora_codex",
  "basketball_court",
  "boxing_legend",
  "casino_royale",
  "cheetah_spots",
  "codex_da_vinci",
  "crimson_crown_2d",
  "egypt_nile",
  "football_pitch",
  "forged_carbon",
  "galaxy",
  "graffiti",
  "graffiti_neon",
  "gravity_falls",
  "greek_olympus_2d",
  "heritage_crest",
  "ivory_tennis",
  "jade_luxe",
  "kawaii_kitty",
  "looney_tunes",
  "minion_yellow",
  "nebula_glass",
  "ocean_2d",
  "olympic_gold",
  "polo_navy",
  "racing_green",
  "rick_morty_portal",
  "samarkand_heritage",
  "serpent_scale",
  "shinobi_path",
  "shinobi_way",
  "snow_leopard",
  "soviet_carpet",
  "starry_night",
  "turtle_power",
  "uzbekistan_2d",
  "uzbekistan_35",
  "venom_symbiote",
  "vintage_mickey",
  "volt_sport",
];

module.exports = {
  id: "142_retire_deleted_card_themes",
  async up(client) {
    await client.query(`
      INSERT INTO unqx_deleted_themes (theme_key)
      SELECT unnest($1::text[])
      ON CONFLICT (theme_key) DO NOTHING
    `, [retired]);
    await client.query(`
      UPDATE profile_cards SET theme = 'default_dark', custom_color = NULL, updated_at = now()
      WHERE theme::text = ANY($1::text[])
    `, [retired]);
    await client.query(`
      DELETE FROM unqx_visual_style_labels
      WHERE style_kind = 'theme' AND style_key = ANY($1::text[])
    `, [retired]);
  },
};
