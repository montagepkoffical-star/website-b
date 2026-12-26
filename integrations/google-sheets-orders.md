# Send new MontagePK orders to Google Sheets

The website saves orders in Supabase first. The Sheet is a second copy for
operations. This setup uses a Supabase `orders` INSERT webhook and a Google Apps
Script web app owned by `montagepkoffical@gmail.com`.

1. Sign in to `montagepkoffical@gmail.com` and open the supplied spreadsheet.
2. Open **Extensions → Apps Script**. Replace the starter code with
   `google-sheets-orders.gs` from this folder and save it.
3. In **Project Settings → Script properties**, add `WEBHOOK_SECRET` with a new,
   long random value. Keep it private.
4. Choose **Deploy → New deployment → Web app**. Set **Execute as: Me** and
   **Who has access: Anyone** so Supabase can call it. Authorize the script using
   the montagepk Google account. Copy the deployment URL ending in `/exec`.
5. In the Supabase project, open **Database → Webhooks → Create a new webhook**.
   Name it `orders_to_google_sheet`, choose table `public.orders`, event `INSERT`,
   method `POST`, and set the URL to the Apps Script deployment URL followed by
   `?token=YOUR_WEBHOOK_SECRET`. Keep the URL and token private.
6. Place a small test order through checkout. Confirm it appears once in the
   `orders` table and once in the spreadsheet's `Orders` tab. If the Sheet is
   missing a row, inspect Supabase webhook delivery logs and Apps Script
   **Executions**. The order remains saved in Supabase even if the Sheet sync fails.

The script creates the `Orders` tab and its headers on the first delivery. It
uses the order UUID to avoid duplicate rows on repeated webhook deliveries.
The webhook is configured only for inserts; later status changes remain in
Supabase until a separate update sync is added.
