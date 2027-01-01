# Microsoft Clarity checkout funnel

The storefront sends these Clarity custom events:

| Event | When it fires |
| --- | --- |
| `ProductViewed` | A product detail page becomes interactive. |
| `AddedToCart` | Cart validation succeeds and the item is saved in the browser cart. |
| `CheckoutStarted` | Checkout has a valid, nonempty cart quote. |
| `OrderSubmitted` | The server has saved the order in Supabase. |

After `OrderSubmitted`, Clarity also receives the internal `order_id` and
`order_channel` tags. No email, phone, name, or address is sent as a Clarity tag.
The `OrderSubmitted` event means a pending order was saved. A confirmed Meta
`Purchase` is still created separately by the server when staff confirms the
order; it is not a Clarity browser event.

## Create the funnel in Clarity

Clarity must first collect each API event before it becomes selectable. In
**Settings → Smart events → New event → API events**, verify that
`AddedToCart`, `CheckoutStarted`, and `OrderSubmitted` have been detected.
If needed, create a named smart event from each detected API event.

Then open **Settings → Funnels → New funnel** and add these smart event steps
in order:

1. `AddedToCart`
2. `CheckoutStarted`
3. `OrderSubmitted`

Name it **Cart to saved order** and save. This includes customers who use quick
add from a collection without opening a product page. For checkout-only
friction, create a second funnel with `CheckoutStarted` → `OrderSubmitted`.
Use the funnel's recordings icon to inspect sessions that dropped out at a step.
Filter by device or campaign to compare mobile and tagged ad traffic.

The Clarity loader mounts only on storefront pages. Admin pages do not mount it;
navigation from a tracked storefront document into `/admin` forces a fresh page
load so the existing Clarity session does not follow staff into the dashboard.
Older admin sessions recorded before this change can still appear in historical
Clarity data; filter them by URL there.

The live project showed **No API events detected** when this setup was first
attempted. The funnel cannot be saved with the intended event steps until
Clarity has ingested them, including a genuine saved order for `OrderSubmitted`.

Microsoft's setup guide: https://learn.microsoft.com/en-us/clarity/setup-and-installation/funnels
