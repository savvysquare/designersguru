# Guru Designers — site structure and update rules

The site is one connected system: **Studio** (/), **Guru Card** (/card), **Guru Boost** (/boost) and **Guru Earn** (/earn).
Every update must keep these rules.

## 1. Navigation has one source of truth
- All menus and footers read from `src/lib/site.ts` (`PRODUCTS`, `STUDIO_LINKS`, `START_LINKS`, `CONTACT`).
- Adding a page or product: add it to `site.ts` first. Never hard-code a menu or footer list in a page.
- Homepage uses `Navbar` + `Footer` (which renders `SiteFooter`). Every other page uses `CardHeader` (includes the product menu and mobile menu) and `SiteFooter`, except app-like dashboards with a bottom tab bar (card member area, Earn dashboard, admin).

## 2. Headers must stay sleek
- One line on every screen size: logo never wraps, controls are equal-height pills (`headerButton`, `headerButtonPrimary`, 36px).
- On phones keep at most: logo, one action, menu button. Extra controls (currency, secondary links) go into the menu.
- Pages showing prices pass `showCurrency` to `CardHeader` instead of placing their own currency picker.

## 3. Cross-link every product where it helps the visitor
- Homepage: hero product chips + the "Everything Guru" section (`GrowthStrip`) must list every product and how they connect (Earn → Card → Spend/Boost → new Earn tasks).
- /card: "Your card does more" (design, Boost, Earn). /boost: pay with Guru Card + earn instead. /earn: spend earnings on a card + boost your own business. /brief: pay less with a Guru Card. /diy: Boost the post, pay less for finishing with a Guru Card, full projects via /brief. Boost reports: boost again + Guru Card.
- A new product or feature gets: a `site.ts` entry, a homepage tile, and at least one contextual link from each related product.

## 4. Copy
- Trust first, never hype: specific numbers, free first steps, clear next action. Only promise what the system or team delivers.
- Prices are charged in naira; other currencies are estimates marked "≈".

## 5. Forms and mobile
- Form fields are 16px on phones (no iOS zoom). Phone numbers use `PhoneInput` (country code + number).
- Check layouts at 375px wide before shipping.

## Guru DIY (/diy)
- Users write a BRIEF, never a prompt. The platform makes the design decisions.
- Flow: pick a format (flyer, social, story, logo, business card, banner, invite, thumbnail), then one box. Users drop in notes, links, documents (PDF, Word, text) and images, by typing, pasting or dragging. One click gives 4 finished options. The engine opens links (public addresses only), reads documents, and decides each image's role (logo, photo to place, taste reference, or ignore).
- Backend: supabase/functions/diy-design. The brain is Google Gemini on the free tier (secret GEMINI_API_KEY). It falls back through free models as each one's quota runs out. Artwork comes from Cloudflare Workers AI FLUX.2 klein 4B on the free 10k neurons/day (secrets CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN). Optional premium brain: ANTHROPIC_API_KEY with DIY_BRAIN=claude. Flow: the art director (JSON) picks 4 directions and writes artwork prompts; each option gets a painted artwork, then an SVG layout with the type and logo on top. Logos, photos, artwork and Google Fonts are embedded. The page offers a PNG download (2x) and an editable SVG.
- Storage (brief-uploads bucket): diy/uploads, diy/results, diy/jobs/{day}/{id}.json (one record per run), diy/usage (6 free runs per visitor per day).
- To grow the inspiration base, add entries to DIY_STYLES. To add a format, add it to both DIY_FORMATS and src/lib/diy.ts.

### DIY layout system (supabase/functions/_shared/diy-layouts.ts)
- The AI never draws freehand except for logos. It picks one of 13 professional layouts and fills it with copy, palette, type pair and an artwork prompt. The layouts are: hero_left, hero_center, campaign, countdown, webinar, event_card, editorial_list, type_poster, magazine, quote, minimal_concept, arc_bottom and biz_card.
- Rules built into the code:
  - Two type families at most.
  - WCAG contrast: text colour auto-corrects to 4.5:1, or 3:1 for large text.
  - 60/30/10 colour.
  - Text is measured with real font metrics (opentype.js) and fitted, so it can't overflow.
  - Artwork composition is set by the layout, so the subject leaves room for the text.
- The layouts are distilled from about 120 reference designs and these books: Combining Typefaces, the accessibility playbooks, Tubik and Designing Design Systems.
- To add a layout, append to LAYOUTS with a render() and an art() composition. It is then available to the AI automatically.

### DIY quality pipeline
The steps run in this order:
1. Research produces a brand and industry profile.
2. The art director plans 5 options (composition plan, layout, palette, fonts, picture treatment).
3. The creative director's self-review fixes weak plans.
4. Each option's picture is fetched or painted.
5. A retoucher check runs: it repaints pictures that have text or defects and finds the focal point.
6. Pictures are edited: smart crop, graded, duotone, mono or framed; cut-outs get a floor shadow.
7. The layout is rendered.
8. QC: the design is rasterised (resvg-wasm) and scored 1–10 by the creative director.
9. Anything below 8 gets one targeted repair (picture, layout, treatment or copy).
10. The best 4 are kept, preferring different layouts.

Every step is time-budgeted to stay within the edge function limit.
