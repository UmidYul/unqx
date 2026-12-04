module.exports = {
  id: "110_add_p2p_market",
  async up(client) {
    await client.query(`
      ALTER TYPE "SlugStatus" ADD VALUE IF NOT EXISTS 'resale';

      CREATE TABLE p2p_listings (
        id uuid PRIMARY KEY,
        slug_id uuid NOT NULL REFERENCES slugs(id) ON DELETE RESTRICT,
        code text NOT NULL,
        seller_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        price bigint NOT NULL CHECK (price BETWEEN 1 AND 9000000000000),
        state text NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'sold', 'closed')),
        previous_status "SlugStatus" NOT NULL,
        was_primary boolean NOT NULL,
        payout_cipher text,
        payout_last4 text NOT NULL CHECK (payout_last4 ~ '^[0-9]{4}$'),
        closed_reason text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX p2p_listings_one_open_slug ON p2p_listings (slug_id) WHERE state = 'open';
      CREATE INDEX p2p_listings_seller_id_created_at_idx ON p2p_listings (seller_id, created_at);
      CREATE INDEX p2p_listings_state_created_at_idx ON p2p_listings (state, created_at);
      CREATE INDEX p2p_listings_code_state_idx ON p2p_listings (code, state);

      CREATE TABLE p2p_deals (
        id uuid PRIMARY KEY,
        listing_id uuid NOT NULL REFERENCES p2p_listings(id) ON DELETE RESTRICT,
        buyer_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        state text NOT NULL DEFAULT 'requested' CHECK (state IN ('requested', 'review', 'transferred', 'completed', 'cancelled')),
        price bigint NOT NULL CHECK (price > 0),
        commission bigint NOT NULL CHECK (commission >= 0),
        service_fee bigint NOT NULL CHECK (service_fee > 0),
        total bigint NOT NULL CHECK (total = price + commission + service_fee),
        rate_date text NOT NULL,
        expires_at timestamptz NOT NULL,
        payment_ref text UNIQUE,
        payout_ref text UNIQUE,
        analytics_archive_key varchar(20) UNIQUE,
        cancelled_note text,
        reviewed_by text,
        transferred_by text,
        completed_by text,
        payout_accessed_by text,
        payout_accessed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX p2p_deals_one_pending_listing ON p2p_deals (listing_id) WHERE state IN ('requested', 'review');
      CREATE INDEX p2p_deals_buyer_id_created_at_idx ON p2p_deals (buyer_id, created_at);
      CREATE INDEX p2p_deals_listing_id_created_at_idx ON p2p_deals (listing_id, created_at);
      CREATE INDEX p2p_deals_state_expires_at_idx ON p2p_deals (state, expires_at);

      CREATE FUNCTION guard_open_p2p_slug() RETURNS trigger LANGUAGE plpgsql AS $guard$
      BEGIN
        IF OLD.status::text = 'resale'
          AND (NEW.status IS DISTINCT FROM OLD.status OR NEW.owner_id IS DISTINCT FROM OLD.owner_id
            OR NEW.full_slug IS DISTINCT FROM OLD.full_slug OR NEW.is_primary)
          AND EXISTS (SELECT 1 FROM p2p_listings WHERE slug_id = OLD.id AND state = 'open') THEN
          RAISE EXCEPTION 'This UNQ is in an open P2P listing';
        END IF;
        RETURN NEW;
      END;
      $guard$;
      CREATE TRIGGER guard_open_p2p_slug BEFORE UPDATE ON slugs FOR EACH ROW EXECUTE FUNCTION guard_open_p2p_slug();
    `);
  },
};
