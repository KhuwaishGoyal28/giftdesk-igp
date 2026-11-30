# Storefront redesign (Nov 2026)

Public storefront only. CRM (`/crm`), client portal (`/portal`), APIs, database and Supabase policies are untouched.

## Direction

- **Overall shopping experience:** modelled on igp.com's structure (shortcut tile row, peek hero carousel, product rails,
  occasion cards, budget strip, mega menu, search with suggestions). Nothing copied: own layout, copy and visuals.
- **Video section:** the idea of fnp.com's shoppable portrait clips ("Gift Stories"). Own player and design.
- **Identity:** ink `#16152B` (from the logo) + champagne gold on warm paper; Playfair Display headings, Outfit body.
  Tokens live under `.store-skin` in `src/app/globals.css` (`--rg-*`), so CRM styles are not affected.

## What comes from real data

| Surface | Source |
| --- | --- |
| Products, names, photos, prices, MOQ, colours | `products`, `product_variants`, `product_images` via `getPublicCatalogueProducts()` (unchanged) |
| Product ranges ("6–7 in 1 Gift Sets", "Bottles & Flasks", …) and their counts | The storage folder each product photo lives in (`product-images/<folder>/…`), mapped in `src/lib/catalogue/product-lines.ts` |
| Categories, collections, occasions | Existing `categories` table and `src/lib/catalogue/collections.ts` (empty ones are hidden, not deleted) |
| "Popular picks" rail | Real order lines + shortlist interests (existing `trending-data.ts`); falls back to "Editor's picks" when there is no activity |
| Hero banners | Any live rows in `site_banners` (CRM > Banners) are shown first; currently none exist |
| Figures row | Counts computed from the live catalogue (products, ranges, gift sets, categories) |
| Order steps / "Why Robust Gifting" | Describes what the CRM actually does (quotation with line-by-line decisions, mockups, staged production, courier tracking, GST invoice) |

## What was generated (kept separate from business data)

- `public/site/stories/*.mp4` + `*.webp` — 8 vertical clips (~10 s, 0.3–0.7 MB) rendered with ffmpeg from the
  catalogue's own product photos. SKUs per clip and the editorial titles/blurbs are in `src/lib/site/gift-stories.ts`
  (`source: 'generated'`). If those SKUs are removed the clip still plays but its product list shrinks; re-render
  the clips if the photos change.
- Hero and programme copy in `src/components/store/home.tsx` (`HERO`, `PROGRAMMES`). Art in `public/site/hero/*`
  was created for the previous storefront and is reused.
- No reviews, testimonials, ratings, client logos, certifications or business statistics were added. There are no
  brand records (`brands` is empty), so there is no "featured brands" section.

## Missing information (needs the business)

1. **Product names:** 474 of 524 products are named with style codes (`RG-K724`). Cards show the range label above the
   code so they still read well, but proper names would help search and SEO.
2. **Descriptions:** only ~50 products have a description.
3. **Contact details** (phone, email, address, GSTIN) are not recorded anywhere in the project, so the footer has no
   contact block; enquiries go through the quote / bulk forms (both create CRM leads).
4. **Brand/vendor showcase:** no brand records exist.
5. **Real customer content** (reviews, client logos, photos of delivered orders) — none in the database; sections were
   left out rather than invented.
6. **Banners:** `site_banners` is empty; add seasonal banners in CRM > Banners and they appear first in the hero.
7. **Empty collections:** New Joiner Essentials, Welcome Kits and Self-Care have no matching live products and are hidden.

## Fix included

`/collections/[slug]` and `/categories/[slug]` sent real prices to the browser for signed-out corporate visitors
(the UI showed "Sign in for price", but the prices were in the page payload). Both now strip prices with
`withoutPrices()` (`src/lib/site/corporate-gate.ts`), as `/catalogue` already did.

## Files

- New: `src/components/store/*` (header, footer, home, hero carousel, rails, product card, gift stories, blocks,
  product detail, listing header), `src/lib/catalogue/product-lines.ts`, `src/lib/site/gift-stories.ts`.
- Restyled in place: `catalogue-listing.tsx` (adds `?line=` range filter), `catalogue-browser.tsx`,
  `site-product-card.tsx`, `boxup-product-card.tsx`, `site-shell.tsx`, product pages, collections/categories pages,
  small style updates to price, wishlist, cart and bulk-enquiry buttons.
- `BUDGET_BANDS` re-sized to the catalogue (under ₹100 … ₹1,000+); old budget links fall back to "any budget".
- Previous home components (`boxup/*-home.tsx`, `public-home.tsx`, `personalized-home.tsx`) are no longer routed but kept.

## Cart, shipping and quotes (same backend as the live site)

The live deployment (robust-gifting-crm-jet.vercel.app) runs this same code, so no backend was ported; the new UI
now uses all of it:

- **Cart** (`/cart`): localStorage cart, prices re-checked against the database (`refreshCartPrices`), shipping from
  `org_settings` slabs (`deliveryChargeFor`), free-delivery threshold, GST-inclusive totals, then the existing
  `/checkout` → review (promo code) → pay → confirmation flow. Checkout pages now render inside the storefront shell.
- **Quote for the whole cart**: the existing `submitCartQuote` action (one CRM lead with every line itemised).
- **Quote for one product**: "Request a quote" on every corporate card and product page, for signed-out visitors too
  (existing `submitPublicQuote`, creates a CRM lead with product + colour).

**Database note:** the live site uses Supabase project `enhnpiyakewkloufeetf` (shipping slabs configured: 1 item ₹80,
2–10 ₹120, 11+ ₹150). This local copy's `.env` points at the older project `zrfetfibatcuvwogyvjn`, which has no slabs
set, so the local cart shows the flat/free charge. Point `.env` at the live project's keys to match exactly.

## Catalogue upload, content and polish (Nov 20)

- **Thumbnails:** every product photo upload (CSV import, product form, gallery) also writes a 480px WebP to
  `product-images/thumbs/<path>.webp` (`src/lib/products/thumbnails.ts`). Store cards load it directly (no on-demand
  resize, which was what made new images take up to ~19 s on Vercel) and fall back to the original if it is missing.
  Existing photos: `node scripts/generate-product-thumbnails.mjs` (dry run) then `--apply`. Off by default (2026-11-25:
  the backfill had not been run, so every card requested a missing file first); switch on with
  `NEXT_PUBLIC_PRODUCT_THUMBS=1` after the backfill. Images keep a fixed box with a soft shimmer until loaded.
- **Auto-update:** product, price, photo and import actions call `refreshStorefrontCatalogue()` (expires the
  `catalogue` cache tag), so counts, range cards, New arrivals, Popular, Premium shelf and occasion counts update at once.
- **Names/codes:** products without a real name show "Range + RG code" (e.g. "Keychain RG-K153"); supplier SKUs (HGS-…)
  are never rendered publicly — pages show the RG code (`publicCode`, `displayName` in product-lines.ts).
- **Import report:** all failed rows listed (scrollable table) with a "Download failed rows (CSV)" button.
- **Business details** (footer, quote page, WhatsApp button, GSTIN): `NEXT_PUBLIC_BUSINESS_*` in `.env`; each item is
  hidden until set. The floating button opens WhatsApp when a number is set, otherwise Request a quote.
- **Policies:** `/policies/privacy|terms|refund|shipping` — DRAFT text in `src/lib/site/policies.ts`; time windows are
  `NEXT_PUBLIC_POLICY_*` settings. Review before publishing.
- **Shipping when the slab column is missing:** standard slabs (₹80/₹120/₹150) apply instead of free.
