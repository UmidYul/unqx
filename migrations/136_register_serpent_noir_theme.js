module.exports = {
  id: "136_register_serpent_noir_theme",
  async up(client) {
    await client.query(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'CardTheme') THEN
          ALTER TYPE "CardTheme" ADD VALUE IF NOT EXISTS 'serpent_noir';
        END IF;

        IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'cardtheme') THEN
          ALTER TYPE cardtheme ADD VALUE IF NOT EXISTS 'serpent_noir';
        END IF;
      END $$;
    `);
    await client.query(`
      INSERT INTO unqx_visual_style_labels (style_kind, style_key, display_name, is_active)
      VALUES
        ('theme', 'serpent_noir', 'Змеиное золото', true),
        ('frame', 'golden_viper', 'Золотая змея', true)
      ON CONFLICT (style_kind, style_key) DO NOTHING
    `);
  },
};
