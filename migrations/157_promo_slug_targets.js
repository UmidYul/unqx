module.exports = {
  id: "157_promo_slug_targets",
  async up(client) {
    await client.query(`
      ALTER TABLE promo_codes ADD COLUMN IF NOT EXISTS slug_targets TEXT[] NOT NULL DEFAULT '{}'
    `);
  },
};
