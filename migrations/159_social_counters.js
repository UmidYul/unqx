module.exports = {
  id: "159_social_counters",
  async up(client) {
    await client.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS hide_followers BOOLEAN NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS hide_following BOOLEAN NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS followers_boost INTEGER NOT NULL DEFAULT 0 CHECK (followers_boost BETWEEN 0 AND 1000000),
        ADD COLUMN IF NOT EXISTS following_boost INTEGER NOT NULL DEFAULT 0 CHECK (following_boost BETWEEN 0 AND 1000000);
      ALTER TABLE profile_wall_posts
        ADD COLUMN IF NOT EXISTS likes_boost INTEGER NOT NULL DEFAULT 0 CHECK (likes_boost BETWEEN 0 AND 1000000);
    `);
  },
};
