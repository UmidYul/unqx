module.exports = {
  id: "158_register_one_win_theme",
  async up(client) {
    await client.query(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'CardTheme') THEN
          ALTER TYPE "CardTheme" ADD VALUE IF NOT EXISTS 'one_win';
        END IF;

        IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'cardtheme') THEN
          ALTER TYPE cardtheme ADD VALUE IF NOT EXISTS 'one_win';
        END IF;
      END $$;
    `);
    await client.query(`
      INSERT INTO unqx_visual_style_labels (style_kind, style_key, display_name, is_active)
      VALUES ('theme', 'one_win', '1win', true)
      ON CONFLICT (style_kind, style_key) DO NOTHING;
      INSERT INTO unqx_theme_access (theme_key, restricted) VALUES ('one_win', true)
      ON CONFLICT (theme_key) DO NOTHING;
    `);
  },
};
