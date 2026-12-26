# Meta Pixel, Supabase, and Google Sheets order tracking

Pixel / dataset ID: `879231076673243`. Production origin: `https://montagepk.com`.

## Event rules

- The Pixel sends `PageView` on site navigation.
- A saved order sends browser and server `Lead` events with the same `event_id` (`order-<UUID>`). This happens only after Supabase accepts `place_order`.
- The first transition to `orders.status = confirmed` sets `confirmed_at`. That transition queues a protected request to `/api/orders/purchase-dispatch`, which claims the order row, sends Meta `Purchase` with `event_id = purchase-<UUID>`, and records `meta_purchase_sent_at`. The claim prevents simultaneous workers from sending the same order. A daily Vercel Cron retries confirmed orders without a sent timestamp. If the Meta request succeeds but the timestamp update fails, a later retry may send the same event ID again; verify Meta deduplication in Test Events.
- The database is the authority for status. Changing a Sheet Status cell calls `/api/orders/status`; that endpoint updates Supabase. A Supabase INSERT/UPDATE webhook updates the Sheet. Script-driven Sheet changes do not invoke the installable edit trigger, so these updates do not loop.
- Opening WhatsApp or viewing a thank-you screen never sends Purchase.

## Production configuration

1. `SITE_URL=https://montagepk.com` and `META_CAPI_ACCESS_TOKEN` are stored as Vercel production environment variables. The access token must never be added to browser code or Git.
2. Add the project's **Supabase secret API key** as `SUPABASE_SECRET_KEY` in Vercel production. Obtain it from the project API Keys settings. It is needed only by protected server routes for order metadata, Sheet status changes, and Purchase delivery. Never use a `NEXT_PUBLIC_` prefix.
3. Vercel production has generated `SHEET_STATUS_SECRET`, `ORDER_WEBHOOK_SECRET`, and `CRON_SECRET`. Matching values were saved in the ignored `.env.local` file for setup. Supabase Vault has the Purchase webhook secret. Keep these private.
4. Deploy the application code and database migrations. The Purchase database trigger and tracking columns were applied to the connected Supabase project on 26 December 2026.
5. Complete the Apps Script deployment and Supabase-to-Sheet webhook as described in `google-sheets-orders.md`. Add `STATUS_SYNC_URL=https://montagepk.com/api/orders/status` and matching `STATUS_SYNC_SECRET` to Apps Script properties. Run `installStatusEditTrigger` once in Apps Script.
6. Restrict spreadsheet sharing to the owner and named staff. The linked spreadsheet currently has an **anyone with link: writer** permission; this must be removed before customer orders are synced.
7. Use Meta Events Manager Test Events with a temporary `META_TEST_EVENT_CODE`. Place an order, then confirm it in Supabase. Verify one browser/server Lead pair and one server Purchase. Confirm the Sheet status updates. Repeat with a second test order confirmed from the Sheet. Remove the test code afterward.
8. Check local privacy notice and consent handling before enabling customer-data sharing in each market.

## Operational checks

- `orders.status` is the definitive state; `meta_purchase_sent_at` shows Meta accepted the Purchase request. Google Sheets can be repaired from Supabase if a webhook delivery fails.
- A Sheet edit that cannot update Supabase is reverted and annotated in the Status cell.
- The protected Purchase endpoint is notified by a Supabase `orders` status trigger; daily Cron picks up missed or failed deliveries. Review Vercel logs and Supabase `pg_net` delivery logs if a confirmed order remains unsent.
- Keep the spreadsheet `Order ID` column intact. It is the cross-system identity key.
