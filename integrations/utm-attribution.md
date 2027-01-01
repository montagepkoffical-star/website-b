# Order attribution and admin reporting

Add this URL-parameters template to each Meta ad that sends people to the storefront:

```text
utm_source=meta&utm_medium=paid_social&utm_campaign={{campaign.name}}&utm_id={{campaign.id}}&utm_term={{adset.name}}&utm_content={{ad.name}}&utm_placement={{placement}}&campaign_id={{campaign.id}}&adset_id={{adset.id}}&ad_id={{ad.id}}
```

Keep names consistent across ads. The stable campaign, ad set, and ad IDs make it
possible to compare results if display names change. Google Analytics recognizes
`utm_source`, `utm_medium`, `utm_campaign`, `utm_id`, `utm_term`, and `utm_content`;
the placement and extra IDs are stored for the MontagePK admin report.

On a tagged visit, the storefront stores the earliest tagged touch and the latest
tagged touch in a first-party cookie and local storage. A direct return visit does
not replace tagged attribution. Checkout sends that state with the order request.
The order RPC saves the full state in `orders.utm_data` and the latest touch in
the individual `utm_*`, `ad_*`, landing-path, and referrer-host columns within the
same order transaction. The Sheet webhook forwards the individual columns.

Use **Admin → Analytics** to compare tagged orders, confirmed sales, cancellation
rates, and campaign/creative/ad set/placement breakdowns. Clicking a breakdown
row opens the matching orders. The Orders CSV exports the attribution fields.
UTM attribution describes where a visitor came from; it does not turn a pending
order into a Purchase event. Purchase is still sent only after confirmation.

Orders placed before UTM capture cannot be assigned a campaign retroactively if
they have no saved attribution. A missing UTM on a Meta order is reported as
"Meta (no UTM)" when a Meta click identifier was captured.
