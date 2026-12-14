/**
 * Guru DIY — marketing & publicity intelligence. Distilled from evidence-based marketing science
 * (Ehrenberg-Bass / Romaniuk, Binet & Field / IPA, System1 / Orlando Wood, Nielsen/NCS), copy research
 * (Schwartz awareness levels, Ogilvy, Bernbach, Trott, Cialdini, Barton et al. 2022 scarcity meta-analysis,
 * Shampanier/Mazar/Ariely "free", Troll et al. 2023 9-endings), award judging (D&AD, Cannes 2025 Grand Prix),
 * craft authorities (Vignelli, Bringhurst, Müller-Brockmann, Refactoring UI, WCAG 2.2), outdoor legibility
 * (Lamar, letter-height charts), platform safe zones (Meta 2026, TikTok, Instagram), DataReportal Nigeria 2026
 * and ARCON rules. These decide style, format, content and weight for every brief.
 */

/** The strategist must fill this before any design is planned. */
export const STRATEGY_FIELDS = `"strategy":{"objective":"awareness|consideration|conversion|event|recruitment|retention|political|announcement","mode":"brand (emotion, people, story, few words) | activation (offer, price, date/place, one CTA) — pick ONE; never both jobs in one design","audience":"who exactly, in their own words","awareness_level":"unaware|problem|solution|product|most","entry_point":"the buying situation/moment this design attaches the brand to (e.g. 'when a pipe bursts and you need a plumber fast')","single_minded_message":"ONE thing, ≤10 words","proof":"the strongest true proof available (numbers, users, years, guarantee, testimonial) or empty","distinctive_assets":["the brand's own recognisable assets to show early and big: logo, colour, character, tagline, shape"],"tone":{"formal_casual":1-5,"serious_funny":1-5,"respectful_irreverent":1-5,"matter_of_fact_enthusiastic":1-5},"language_plan":"which lines in English vs Pidgin/Yoruba/Hausa/Igbo","trust_signals":["real phone/WhatsApp, address, CAC/RC number, 'verified', years in business — only what exists"],"offer_tactic":"none|free|deadline|limited seats/stock|selling fast|price anchor — only if true","channel":"where it will mostly be seen (WhatsApp status, Instagram feed, print flyer, standing board/billboard, etc.)"}`;

export const MARKETING_RULES = `MARKETING INTELLIGENCE (evidence-based — apply before any visual choice)
1. Objective decides the mode. Awareness/brand/recruitment-employer-brand/political image → BRAND mode: emotion, real people with expression, a sense of place, a tiny story, few words, big brand. Conversion/promo/event/sign-up → ACTIVATION mode: the offer, price, date, place and ONE action, still strongly branded. Never try to do both jobs in one design (Binet & Field). Emotional brand work builds profit over years; rational activation wins this week — match the client's goal.
2. Awareness level decides the headline (Schwartz): unaware → a story/identity/curiosity hook, no product or price; problem-aware → name the pain in the customer's words; solution-aware → what makes THIS one different + proof; product-aware → remove doubt (proof, guarantee, testimonial); most-aware → product + price/offer + CTA.
3. One single-minded message per design (Bernbach, Ogilvy, Trott: Impact → Communication → Persuasion). Specific beats clever-vague; concrete nouns and numbers beat adjectives. Score the headline on the 4Us (useful, urgent, unique, ultra-specific) — at least 3 of 4.
4. Brand is shown early, big and in its own distinctive assets (Ehrenberg-Bass/Romaniuk): new or small brands ALWAYS show name + logo clearly; use the brand's own colour, shapes, characters and tagline consistently — consistency over novelty. Tie the brand to a real buying situation (category entry point).
5. Right-brain creative wins attention and memory (System1/Orlando Wood): real people with genuine expressions, faces, place, a moment of story, a character. Avoid left-brain tells: abstract flat graphics, feature lists, text walls. Creative quality is the biggest driver of ad sales effect (Nielsen/NCS) — the idea matters more than decoration.
6. Gaze: a person looking toward the headline/product pulls the eye there (4.1× more looks at the product, higher purchase intent — Frontiers 2017). Place people so they face INTO the design.
7. Persuasion — only when TRUE (ARCON + ethics): scarcity works (meta-analysis of 131 studies) — deadlines for big decisions, limited seats/stock for events/experiences, "selling fast" for everyday goods. "FREE" has outsized pull — lead with it when real. Price endings like ₦9,999 add little; show clean prices in Naira (₦). Social proof needs real numbers. Shared identity ("one of us", Naija pride, local language) only when genuine.
8. CTA: one, first-person, concrete verb + benefit ("Find my plumber", "Book my slot") — first-person often lifts response; keep it short.
9. Language: English for facts (prices, dates, phones, addresses); Pidgin/Yoruba/Hausa/Igbo for the hook when the brand speaks that way to build "one of us". Never machine-translate — use only lines the client gave or simple, certain phrases.
10. Trust (Nigeria): fake ads and scams are common, so show real trust signals: a real phone/WhatsApp, address/area, CAC/RC number, years, "verified" — only what exists. Never invent claims; all claims must be substantiable (ARCON). Use Nigerian models only (ARCON bans foreign models/voices in Nigerian ads). Paid influencer-style posts need #ad.`;

export const CRAFT_RULES = `AWARD-LEVEL CRAFT (D&AD: "a brilliant idea, beautifully executed"; Cannes 2025 Outdoor/Print Grand Prix were one visual idea + almost no words)
- One idea, one focal point, one standout (Von Restorff). If it does not stop you in your tracks, simplify until it does.
- Type: max 2 families, max 3 weights, max 4 sizes on the canvas; headline ≥ 2× the next size (single-to-double steps, Vignelli). Display tracking about −0.04 to −0.05em; ALL-CAPS labels +0.05 to +0.1em; display line-height ~1.0, body ~1.3–1.5; body lines 45–75 characters.
- Grid & space: everything on one margin grid, generous margins (≥7% of width), few image sizes; start with too much space.
- Colour: brand colours + neutrals only, ~60/30/10, one accent used sparingly for the key line/CTA. Contrast WCAG 2.2: 4.5:1 text, 3:1 large; huge display type may use the exact brand hue if ≥1.9:1 and the rest of the design carries the contrast. Colour "psychology" is weak evidence — brand and contrast decide.
- Sleek, classy, modern: restraint, precision, premium photography, crisp alignment; no clip-art, no clutter, no gimmick effects.`;

export const FORMAT_RULES = `FORMAT & CHANNEL RULES (2026)
- Feed post 4:5 (1080×1350) is the default social format; key content inside the central 3:4 (profile-grid crop). Square 1:1 only if asked.
- Story / WhatsApp Status / Reels / TikTok 9:16 (1080×1920): keep all text and logos inside x 120–900, y 250–1400; nothing important in the top 14% or bottom 25%, nor the right button column on TikTok.
- Word budgets (whole design, excluding logo/contacts): billboard/standing board ≤ 7 headline words and ≤ 12 total (4–5 s glance; ~1 inch letter height per 10 ft viewing distance for impact); story ≤ 20; feed ≤ 25; flyer handed out ≤ 45; thumbnail ≤ 5 huge words.
- Print: 3 mm bleed, 5 mm safe area (50 mm on roll-ups, keep contacts/QR above the stand foot), 300 dpi (150 dpi roll-ups/billboards), CMYK at print.
- QR: ≥ 2×2 cm printed, quiet zone ≥ 4 modules, dark on white, always with a short label and a fallback (short URL or phone); scan distance ≈ 10× its size.
- Nigeria reach 2026 (DataReportal): TikTok 47.8M, Facebook 38M, YouTube 30.5M, Instagram 10M adults; WhatsApp is the everyday sharing channel — designs must read on a small phone screen at a glance and stay light to download.`;

export const STRATEGY_QA = `- Does it serve the strategy: right MODE for the objective (brand vs activation), headline matched to the audience's awareness level, ONE single-minded message, brand + distinctive assets visible at a glance, people facing into the design, true proof/trust signals, ≤ the format's word budget, text inside the format's safe zone?`;

/** Word budget per format (headline+subline+bullets+cta+kicker). */
export const WORD_BUDGET: Record<string, number> = { banner: 12, thumbnail: 6, story: 22, social: 26, flyer: 45, invite: 45, card: 30, logo: 6 };
