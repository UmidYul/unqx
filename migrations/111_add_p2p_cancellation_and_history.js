module.exports = {
  id: "111_add_p2p_cancellation_and_history",
  async up(client) {
    await client.query(`
      ALTER TABLE p2p_deals
        ADD COLUMN cancel_requested_by text CHECK (cancel_requested_by IN ('buyer', 'seller')),
        ADD COLUMN sold_at timestamptz;

      CREATE INDEX p2p_deals_public_sales_idx
        ON p2p_deals (sold_at DESC NULLS LAST, updated_at DESC, id DESC)
        WHERE state IN ('transferred', 'completed') AND payment_ref IS NOT NULL;
    `);
  },
};
