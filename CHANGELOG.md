# Changelog

All dates are 2026. The theme follows semantic-ish versioning by build: each upload is a full theme zip.

## 19 December 2026 — US market build

Baseline: the theme as exported from the store on 19 Dec 2026, 11:15 EET (`theme_export__concrete-atelier-jp7breln-myshopify-com-2-concrete-theme__19DEC2026-1115am`).

### Fixes

- `config/settings_schema.json` was an empty array (`[]`). Every global setting the code read (colour schemes, fonts, layout, card options, cart type, search options) existed only in `settings_data.json`, so the theme editor showed no way to change any of it. Rebuilt as 10 groups and 50 settings, using the setting ids the Liquid and `settings_data.json` already referenced. Nothing in the code changed to make this work; the schema caught up with it.
- Cart drawer free-shipping bar used `cart_free_shipping_threshold`, stored as `100000` (cents, i.e. $1,000.00) against a $100 policy, so the bar promised free shipping at ten times the real number. The drawer now reads `Store facts → free_shipping_threshold` (in store currency) as the single source of truth, falls back to the cart setting only when that is empty, and the stored cart value is corrected to `10000`.
- Search drawer submit button was white on white. Given a visible background and a focus ring.
- Logo wrapped onto two lines at 390 px. Wordmark now holds one line down to 360 px.
- Dynamic checkout button ("Buy it now") was unstyled next to the theme's own button. Matched to the primary button: same height, radius, type scale and focus treatment. It is Shopify's `payment_button` output, so on Shopify Payments it stays Shop Pay branded; the theme styles the wrapper, not the brand mark.
- Cart count in the header, and the result count on collection pages, now carry `aria-live="polite"`, so a screen reader hears the change after add to cart or filtering.
- Collection filters gained a `<noscript>` block with a real submit button, so filtering still works with JavaScript off.
- Footer refund policy link pointed at `/policies/refund-policy`, which 404'd because no policy was published. Link is unchanged; the policy now exists. If the policy is ever unpublished the link will 404 again.

### US market changes

- Announcement bar default and the header group: "FREE DELIVERY OVER EGP 1,500" → a USD free-shipping line driven by the store's own threshold.
- Footer studio line, hero copy, rich-text promise and image-with-text heading: removed Cairo/EGP wording. No `Cairo` or `EGP` string remains anywhere in the theme files.
- Product template: new collapsible **Shipping and returns** block after **Fit and sizing**, with the published US terms (30-day returns, customer pays return shipping unless faulty, $8 under $100 and free over, dispatch 1–2 business days, US delivery 3–5).
- Structured data: every product `Offer` now carries `hasMerchantReturnPolicy` (30 days, return by mail, return shipping fees) and `shippingDetails` (flat rate, US destination, 1–2 day handling, 3–5 day transit). All four numbers come from the new **Store facts** settings group, not from hardcoded values.
- New **Store facts** settings group: `returns_window_days`, `flat_shipping_rate`, `free_shipping_threshold`, `shipping_country`.

### Features added

- **Sticky add to cart (mobile).** Fixed bar with the product title, live variant price and a submit button bound to the real product form. Shown by JavaScript only after the main buy button leaves the viewport, hidden at 990 px and up, so it never exists without JS.
- **Size guide.** `<details>` under the size picker, fed by the `custom.size_guide` metafield, falling back to a section setting, and printing nothing when both are empty.
- **Installments line.** `{{ form | payment_terms }}` under the price. Shopify renders it when the store and cart are eligible and prints nothing otherwise.
- **Facets.** Live result count with `role="status"`, `<noscript>` submit, and colour swatches built from each product's variant images (no invented colour values; no swatches when a product has no per-variant images). Swatches can be switched off in **Product cards**.
- **Quick add popover.** Multi-variant products open a size popover that posts the chosen variant to `cart/add.js`, refreshes the cart count and opens the drawer. Single-variant products still add straight to cart. Without JS the control is a plain link to the product page.
- **Breadcrumb structured data** on product and collection templates, alongside the existing Organization markup on the home page.

### Known gaps at this date

- No reviews app installed: no reviews on the product page and no `aggregateRating` in structured data. The product section accepts app blocks (`@app`), so installing one needs no code change.
- Arabic copy is complete, RTL layout not audited on a device.
- Catalogue has one image per product; the theme renders the full media gallery, so this is content, not code.
- No automated tests or CI; QA is manual.
