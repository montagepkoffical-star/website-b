# MontagePK order tracking

## Event meanings

- `OrderSubmitted` is a custom event for a saved pending order. The browser and
  server share `event_id = submitted-<order UUID>` for deduplication. It is not a
  Purchase or a Lead optimization signal.
- `Purchase` is a server event created once when an order moves to `confirmed`.
  The event ID is `purchase-<order UUID>`. Confirmed must mean an accepted sale;
  if staff use it merely to acknowledge a request, move the Purchase trigger to
  a later verified payment or fulfillment milestone.
- The Pixel sends `PageView`, product `ViewContent`, `Search`, `AddToCart`, and
  `InitiateCheckout` from the browser. Review the live GTM container and Meta
  Events Manager for other automatic events before enabling another source.

## Transaction and delivery

The checkout route calls `place_order_with_tracking` with the server-side
Supabase secret key. That database RPC invokes the existing price-checked order
function, stores the attribution snapshot, and creates a pending
`OrderSubmitted` row in one transaction. The order ID and WhatsApp link are
returned only after the transaction commits. No Meta or Sheet request is on
the critical path.

The `order_tracking_events` outbox stores event ID, occurrence time, status,
attempt count, next attempt, and delivery result. Confirmation creates a
`Purchase` row in the same status transaction. A Vercel Function claims events
with `FOR UPDATE SKIP LOCKED`, sends CAPI, and records success or retry. The
checkout and status routes start a best-effort send after their responses.
Vercel Schedules invokes the same Function every twenty minutes for retries.
The connected Vercel team is on Hobby: a one-minute schedule would exceed its
5,000 monthly schedule runs, and Hobby's 15-minute schedule jitter prevents a
ten-minute cadence. If the plan changes, the schedule can be shortened.

## Deploy in this order

1. Apply migration `20261226150000_tracking_outbox.sql` to the connected
   Supabase project. Existing order migrations must already be present.
2. Confirm Vercel Production has `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
   `SUPABASE_SECRET_KEY`, `META_CAPI_ACCESS_TOKEN`, `SITE_URL`, and `CRON_SECRET`.
   Do not expose the secret key or CAPI token to the browser.
3. Deploy the site code and verify the Vercel Schedule is active. Remove any
   Supabase Database webhook targeting the old `/api/orders/purchase-dispatch`
   route. The old endpoint is inert after this code deploy.
4. Keep the Supabase-to-Google-Sheets webhook for operational sync. It is not
   used to trigger Meta events. Check that both INSERT and UPDATE status sync
   behavior match the Apps Script currently deployed.
5. Use a temporary `META_TEST_EVENT_CODE` for a test order. Verify one
   `OrderSubmitted` pair with the same event ID, then confirm the test order and
   verify one server `Purchase`. Inspect `order_tracking_events` for `sent_at`
   and `last_error`; remove the test code afterward.

The order stores email and phone for operations. Its `meta_context` holds only
the attribution fields used for later matching: `_fbp`, `_fbc`, a captured
Facebook click ID, IP, user agent, and source URL. It does not store the full
cookie header. CAPI hashes email, phone, and first name before transmission.
Implement a privacy notice, consent controls, access limits, and a retention
policy for advertising data before using these signals in markets that require
them. The current code does not provide those controls.

## Monitoring

Inspect counts of `pending`, `processing`, `sent`, and `failed` events daily.
Investigate `failed` rows and orders without expected events. A CAPI request
may be accepted just before a Function stops; a retry uses the same event ID,
so delivery is at least once rather than a guarantee of exactly once.
