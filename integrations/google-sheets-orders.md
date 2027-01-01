# Connect Supabase orders and Google Sheets

The spreadsheet ID is in `google-sheets-orders.gs`. Supabase is the source of truth for status. The Sheet is an editable operations view; only edits to the **Status** column are sent back to Supabase.

## One-time setup in the Google account that owns the Sheet

1. Open the spreadsheet as `montagepkoffical@gmail.com`. Remove its existing **anyone with link: editor** sharing permission. Grant access only to named staff who should see customer details.
2. Open **Extensions → Apps Script**. Replace the starter code with `google-sheets-orders.gs` and save.
3. In **Project Settings → Script properties**, create:
   - `WEBHOOK_SECRET`: the `SHEET_WEBHOOK_SECRET` value from the site's ignored `.env.local`.
   - `STATUS_SYNC_URL`: `https://montagepk.com/api/orders/status`.
   - `STATUS_SYNC_SECRET`: the `SHEET_STATUS_SECRET` value from the site's ignored `.env.local`.
4. Run `installStatusEditTrigger` once in the Apps Script editor and approve its permissions (it also runs `formatOrdersSheet` to add the `Pending` / `Approved` / `Fulfilled` / `Rejected` dropdown and color formatting to the Status column). This is an **installable** trigger because it uses `UrlFetchApp` to call the website.
5. Choose **Deploy → New deployment → Web app**, **Execute as: Me** and **Who has access: Anyone**. Copy the `/exec` URL. The web app rejects requests without the secret; keep the URL with its token private.
6. Store the Apps Script `/exec` URL as `sheet_webhook_url` and the matching token as `sheet_webhook_secret` in Supabase Vault. The existing `sheet_order_webhook` migration installs the INSERT and status UPDATE triggers. Do not also create a Dashboard Database Webhook for the same Sheet, or it will receive duplicate deliveries.
7. Place an order, change its Status dropdown in the Sheet (or in `/admin/orders`) to `Approved`, and verify `public.orders.status` becomes `confirmed`, the Sheet stays `Approved` (blue), and `public.order_tracking_events` has a sent `Purchase` row. Then test a Supabase status change and verify the Sheet updates.

The script creates an `Orders` tab with headers (including Meta attribution match IDs and `UTM Source` / `UTM Medium` / `UTM Campaign` / `UTM Content` / `UTM Term` / `UTM Placement` / `Campaign ID` / `Ad Set ID` / `Ad ID` / `Landing Path`) on its first webhook delivery. Run `formatOrdersSheet` after updating the script to append the new UTM header columns to an existing sheet. It matches rows by `Order ID`, updates Status for existing rows, and appends missing rows. Programmatic Sheet writes do not fire the installable edit trigger. Other customer and price columns should be treated as read-only: editing them in the Sheet does not update Supabase.
