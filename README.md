# Concrete Atelier — Shopify theme

A custom Online Store 2.0 theme for Concrete Atelier, built from scratch for a small-run apparel label selling in the US. No third-party code: no jQuery, no CSS framework, no build step, no CDN assets. 29 KB of CSS and 20 KB of JavaScript, all hand-written and versioned here.

Theme Check (Shopify CLI) on 19 Dec 2026: 62 files inspected, 0 offenses.

## Requirements

- A Shopify store on Online Store 2.0. No apps are required for the theme to work.
- Optional: `@shopify/cli` for `shopify theme check` and `shopify theme dev`.
- Optional: a reviews app (see Reviews below). The theme renders fine without one.

## Install

1. In the admin: **Online Store → Themes → Add theme → Upload zip**.
2. Upload a zip of the theme folders only. Shopify rejects unrelated files at the root, so build the upload zip from this repository rather than zipping the working directory:

   ```
   git archive -o concrete-theme.zip HEAD assets blocks config layout locales sections snippets templates
   ```

   `README.md`, `CHANGELOG.md` and `.git` are for people working on the theme and are deliberately left out of that zip.
3. Preview the theme, then publish.
4. Go to **Theme settings → Store facts** and confirm the four numbers. They feed the structured data and the free-shipping bar (see Store facts).

## Structure

```
assets/      concrete.css, concrete.js — the only two asset files
blocks/      5 theme blocks: button, group, heading, image, text
config/      settings_schema.json (10 groups, 50 settings), settings_data.json
layout/      theme.liquid, password.liquid
locales/     en.default.json, ar.json — 141 keys, ar fully translated
sections/    22 Liquid sections plus 2 section groups (header-group, footer-group)
snippets/    7: facets, icon, meta-tags, pagination, predictive-search-form, price, product-card
templates/   12 JSON templates + gift_card.liquid + 7 customer templates
```

Sections by job:

- **Layout**: `header`, `footer`, `announcement-bar`, `header-group.json`, `footer-group.json`
- **Home**: `hero`, `featured-collection`, `collection-list`, `image-with-text`, `rich-text`
- **Product**: `main-product`, `product-recommendations`
- **Collection and search**: `main-collection`, `main-search`, `main-list-collections`, `predictive-search`
- **Cart**: `main-cart`, `cart-drawer`
- **Content**: `main-page`, `main-blog`, `main-article`, `contact-form`
- **Utility**: `main-404`, `main-password`

Templates: `index`, `product`, `collection`, `list-collections`, `search`, `cart`, `page`, `page.contact`, `blog`, `article`, `404`, `password`. Customer templates live in `templates/customers/`: `account`, `activate_account`, `addresses`, `login`, `order`, `register`, `reset_password`.

Every section carries `presets` (9 of them), so a merchant can add sections from the editor without code. `main-product` accepts app blocks and theme blocks, and includes a generic **Metafield** block that renders any `namespace.key`.

## Settings groups

`Theme settings` in the editor renders from `config/settings_schema.json`:

| Group | Controls |
| --- | --- |
| Colours | Two colour schemes, six values each: background, text, accent, border, button background, button text |
| Typography | Heading and body font pickers, heading scale, uppercase toggle, letter spacing, body scale |
| Layout | Page width, section gap, grid gap, corner radius, animations on/off |
| Product cards | Image ratio, vendor on/off, second image on hover, colour swatches, quick add, text alignment |
| Cart | Drawer or page, order note, free-shipping bar, free-shipping threshold |
| Search | Predictive search on/off, result limit, include pages |
| Store facts | Return window, flat shipping rate, free shipping threshold, shipping country |
| Logo and favicon | Image logo, text logo, favicon |
| Social | Instagram, X, TikTok, YouTube URLs |

No setting is read by the code without being declared here. If you add a setting to a section, declare it in that section's `{% schema %}`; if you add a global one, add it to `config/settings_schema.json`.

## Metafields the code reads

Create these in **Settings → Custom data → Products → Add definition**. The namespace and key must match exactly; the display name can be anything.

| Metafield | Type | Where it renders | If empty |
| --- | --- | --- | --- |
| `custom.size_guide` | Rich text (multi-line text also works) | Product page, inside the **Size guide** `<details>` under the size picker | Falls back to the product section's `Size guide text` setting; if that is empty too, the toggle is not printed at all |
| `custom.badge` | Single line text | Card badge on collection, search and featured-collection cards (e.g. `New`, `Last run`) | No badge |
| `custom.materials` | Rich text | Product page, **Materials** block (the block stores `custom.materials` and can be repointed to any `namespace.key`) | The block hides itself |

The **Metafield** block takes a `namespace.key` string and renders the value with `metafield_tag`, so a new product attribute needs a definition and a block, not code.

The card badge is separate from sale pricing: `on_sale` is computed from `product.compare_at_price > product.price`, so a card shows **Sale** only when a compare-at price is actually set on the selected variant.

## Reviews

No reviews app is installed. The theme has no built-in reviews and prints no rating, so nothing here is a placeholder pretending to be social proof.

The hook is an app block slot on the product section: `sections/main-product.liquid` handles the `@app` block type with `{% render block %}`, and the section schema declares `{ "type": "@app" }`. When the app is installed:

1. Install the app (Judge.me's free tier needs no card).
2. **Theme editor → Product page → Add block → Apps** and pick the app's review widget block.
3. Place it after **Description** (or after the two collapsibles, before **Share**).
4. No code change and no re-upload. The app renders inside the product section.

Ratings in structured data are the app's job, not this theme's: the theme prints no `aggregateRating`, so stars appear in Google results once the app writes its own rating markup, and not before.

## Store facts

**Theme settings → Store facts** — these feed the product structured data in `snippets/meta-tags.liquid`:

- `returns_window_days` (default 30) → `merchantReturnDays` on `MerchantReturnPolicy`, with `returnPolicyCategory: MerchantReturnFiniteReturnWindow`, `returnMethod: ReturnByMail` and `returnFees: ReturnShippingFees`
- `flat_shipping_rate` (default 8) → `shippingDetails.shippingRate.value`
- `shipping_country` (default `US`) → `applicableCountry` and `shippingDestination`
- `free_shipping_threshold` (default 100) → the free-shipping bar in the cart drawer, in store currency. It is the single source of truth for that number; the older `Cart → cart_free_shipping_threshold` setting (stored in cents) is only a fallback for when this one is empty.

Handling time (1–2 business days) and transit time (3–5 business days) are fixed values in `shippingDetails` inside `snippets/meta-tags.liquid`. Edit them there if the carrier promise changes.

Keep the numbers in step with the published policies: 30-day returns, customer pays return shipping unless the item is faulty, $8 under $100 and free over $100, dispatch in 1–2 business days, US delivery in 3–5.

## Local development

```
shopify theme dev --store concrete-atelier-jp7breln.myshopify.com
shopify theme check
```

Run `shopify theme check` before every upload. A clean run is not proof the check works: break a schema on purpose once and confirm it reports an error before you trust a pass.

## Known limits

- No automated tests and no CI. QA is a manual pass: phone and desktop widths, no-JavaScript, keyboard only, and one real order through checkout.
- Arabic copy is complete (141/141 keys) and every string goes through the `t` filter, but the RTL layout has not been audited on a device.
- The catalogue currently has one image per product. The theme renders the full media gallery on the product page (`product.media` loop) and a second image on card hover, so more photography needs no theme work.
- Product photography, About page copy and policy wording are store content, not theme code.
