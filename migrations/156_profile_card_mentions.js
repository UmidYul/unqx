module.exports = {
  id: "156_profile_card_mentions",
  async up(client) {
    await client.query(`
      CREATE TABLE profile_card_mentions (
        owner_id uuid PRIMARY KEY REFERENCES profile_cards(owner_id) ON DELETE CASCADE,
        target_id uuid NOT NULL REFERENCES profile_cards(owner_id) ON DELETE CASCADE,
        label varchar(24) NOT NULL CHECK (length(btrim(label)) > 0),
        CHECK (owner_id <> target_id)
      );
      CREATE INDEX profile_card_mentions_target_idx ON profile_card_mentions(target_id);
    `);
  },
};
