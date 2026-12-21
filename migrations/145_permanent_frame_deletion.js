module.exports = {
  id: "145_permanent_frame_deletion",
  async up(client) {
    await client.query(`
      CREATE TABLE IF NOT EXISTS unqx_deleted_frames (
        frame_key text PRIMARY KEY CHECK (frame_key <> 'none'),
        deleted_at timestamptz NOT NULL DEFAULT now()
      );

      -- An old editor may submit a retired key even after a deployment.
      CREATE OR REPLACE FUNCTION unqx_check_card_frame() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.avatar_frame <> 'none' THEN
          IF TG_OP = 'UPDATE' AND OLD.avatar_frame = NEW.avatar_frame THEN
            RETURN NEW;
          END IF;
          PERFORM pg_advisory_xact_lock_shared(hashtext('unqx.card.frame'), hashtext(NEW.avatar_frame));
          IF EXISTS (SELECT FROM unqx_deleted_frames WHERE frame_key = NEW.avatar_frame) THEN
            NEW.avatar_frame := 'none';
          END IF;
        END IF;
        RETURN NEW;
      END $$;

      DROP TRIGGER IF EXISTS unqx_check_card_frame ON profile_cards;
      CREATE TRIGGER unqx_check_card_frame BEFORE INSERT OR UPDATE OF avatar_frame ON profile_cards
        FOR EACH ROW EXECUTE FUNCTION unqx_check_card_frame();

      -- Block stale rename/activation upserts as well as repeat seed runs.
      CREATE OR REPLACE FUNCTION unqx_check_frame_label() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.style_kind = 'frame' THEN
          PERFORM pg_advisory_xact_lock_shared(hashtext('unqx.card.frame'), hashtext(NEW.style_key));
          IF EXISTS (SELECT FROM unqx_deleted_frames WHERE frame_key = NEW.style_key) THEN
            RETURN NULL;
          END IF;
        END IF;
        RETURN NEW;
      END $$;

      DROP TRIGGER IF EXISTS unqx_check_frame_label ON unqx_visual_style_labels;
      CREATE TRIGGER unqx_check_frame_label BEFORE INSERT OR UPDATE OF style_key, style_kind ON unqx_visual_style_labels
        FOR EACH ROW EXECUTE FUNCTION unqx_check_frame_label();

      INSERT INTO unqx_visual_style_labels (style_kind, style_key, display_name, is_active) VALUES
        ('frame', 'sakura_bloom', 'Ветка сакуры', true),
        ('frame', 'spirit_cat', 'Лунный кот', true),
        ('frame', 'twin_koi', 'Два карпа кои', true),
        ('frame', 'star_compass', 'Звёздный компас', true),
        ('frame', 'race_bolt', 'Поул-позиция', true)
      ON CONFLICT (style_kind, style_key) DO NOTHING;
    `);
  },
};
