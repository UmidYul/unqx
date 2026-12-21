module.exports = {
  id: "146_add_user_google_id",
  async up(client) {
    await client.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS google_id varchar(64);

      CREATE UNIQUE INDEX IF NOT EXISTS users_google_id_key ON users (google_id);
    `);
  },
};
