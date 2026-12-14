/**
 * Guru DIY inspiration base — the design directions the art director picks from.
 * Distilled from what consistently wins on Behance, Dribbble and Pinterest (2025–2026 trend
 * reports, Pinterest Predicts, top shots) plus what works for Nigerian audiences.
 * Add a direction here and every DIY brief can use it — no other change needed.
 */
export type DiyStyle = {
  id: string;
  name: string;
  look: string;        // what it looks like, written for an image model
  palette: string;
  type: string;        // typography
  layout: string;
  bestFor: string[];   // categories / industries / moods it suits
};

export const DIY_STYLES: DiyStyle[] = [
  { id: "swiss-bold", name: "Bold & modern",
    look: "Swiss-style modernism: a strict grid, oversized confident sans-serif headline, generous negative space, one strong accent colour, crisp geometric shapes, no clutter",
    palette: "off-white or near-black base with one vivid accent (orange, electric blue or lime)", type: "heavy grotesk sans (like Inter Display / Neue Haas) set tight, small uppercase labels",
    layout: "asymmetric grid, headline dominates top 40%, details aligned to a clean column", bestFor: ["flyer", "social", "banner", "business", "tech", "agency", "finance"] },
  { id: "afro-modern", name: "Afro-modern",
    look: "contemporary African design: adire and ankara-inspired geometric patterns used as bold borders or panels, rich warm colours, proud and premium, never clip-art",
    palette: "indigo adire blue, terracotta, mustard gold, cream, deep green", type: "strong display sans paired with a warm serif",
    layout: "pattern band framing a clean content area, headline large and centred", bestFor: ["flyer", "event", "fashion", "culture", "food", "celebration", "church", "logo"] },
  { id: "editorial-luxury", name: "Elegant & premium",
    look: "editorial luxury: refined high-contrast serif headlines, lots of breathing room, subtle textures, magazine-cover elegance",
    palette: "cream, ivory, black and muted gold, or deep emerald with champagne", type: "high-contrast didone serif headline, light tracked-out sans for details",
    layout: "centred classic composition with a thin rule and elegant hierarchy", bestFor: ["beauty", "fashion", "real estate", "wedding", "event", "logo", "business card", "hospitality"] },
  { id: "soft-gradient", name: "Fresh tech",
    look: "soft aurora gradients and frosted glass panels, smooth light, subtle 3D, a sleek digital product feel",
    palette: "violet-to-coral or teal-to-lime soft gradients on white or deep navy", type: "clean geometric sans, medium weights",
    layout: "floating glass card holding the message, generous padding, one hero visual", bestFor: ["tech", "app", "fintech", "education", "social", "banner", "thumbnail"] },
  { id: "neo-brutal", name: "Loud & playful",
    look: "neo-brutalism: flat bright colour blocks, thick black outlines, hard offset shadows, stickers and badges, energetic and youthful",
    palette: "saturated yellow, hot pink, cobalt and mint with black outlines", type: "chunky rounded or condensed bold sans, big numbers",
    layout: "stacked blocks and stickers, playful rotation, price or offer in a badge", bestFor: ["social", "story", "promo", "food", "youth", "sale", "thumbnail"] },
  { id: "tactile-collage", name: "Creative collage",
    look: "tactile cut-paper collage: torn paper edges, halftone photo cutouts, tape, grain texture, handmade and human",
    palette: "kraft beige, black, red-orange and one bright pop", type: "mix of bold grotesk and collaged ransom-style letters used sparingly",
    layout: "layered collage around a clear readable headline", bestFor: ["event", "music", "art", "fashion", "story", "creative"] },
  { id: "elemental-folk", name: "Warm & crafted",
    look: "elemental folk: warm hand-drawn illustration, organic shapes, heritage textures, friendly and authentic",
    palette: "sun yellow, clay, sage, cream and ink", type: "warm characterful serif or soft hand-lettered display",
    layout: "illustrated scene or border with the message in a calm area", bestFor: ["food", "bakery", "farm", "kids", "education", "logo", "packaging"] },
  { id: "corporate-trust", name: "Clean & trustworthy",
    look: "clean corporate: clear hierarchy, confident professional photography or iconography, structured blocks, credible and calm",
    palette: "navy, teal or deep green with white and one warm accent", type: "solid humanist sans (like Source Sans / Plus Jakarta)",
    layout: "headline, short benefit list with icons, strong contact strip at the bottom", bestFor: ["business", "finance", "health", "school", "consulting", "logistics", "business card", "banner"] },
  { id: "celebration", name: "Festive & joyful",
    look: "joyful celebration: confetti, light bursts, balloons or florals done tastefully, warm glow, premium party feel",
    palette: "gold, burgundy, royal purple or rose with warm light", type: "elegant script accent with a strong serif or sans headline",
    layout: "centred hero with the name or occasion huge, details in a neat block", bestFor: ["event", "birthday", "wedding", "church", "anniversary", "invite"] },
  { id: "gummy-3d", name: "Glossy 3D",
    look: "inflated glossy 3D type and objects (Pinterest 'gimme gummy'), soft studio lighting, candy-like and eye-catching",
    palette: "candy pastels or bright jelly colours on a soft solid backdrop", type: "inflated 3D bubble headline with simple sans details",
    layout: "big 3D centrepiece with supporting text around it", bestFor: ["social", "story", "thumbnail", "kids", "promo", "beauty", "sale"] },
  { id: "dark-neon", name: "Night & neon",
    look: "dark moody background with glowing neon light, cinematic contrast, sleek nightlife energy",
    palette: "black and deep navy with neon magenta, cyan or electric orange glows", type: "condensed bold sans, glowing accents",
    layout: "dramatic central focal point, headline glowing, details low and neat", bestFor: ["event", "music", "party", "gaming", "thumbnail", "banner"] },
  { id: "organic-natural", name: "Natural & calm",
    look: "organic and botanical: soft leaves, natural light, gentle textures, clean and calm wellness feel",
    palette: "sage, sand, terracotta, cream", type: "soft modern serif with light sans",
    layout: "airy layout, product or photo framed by botanicals", bestFor: ["beauty", "skincare", "wellness", "spa", "health", "food", "logo"] },
  { id: "appetite", name: "Mouth-watering",
    look: "bold food advertising: hero food photography with steam and texture, dynamic splashes, big price badge, appetising",
    palette: "tomato red, warm yellow, deep green, black", type: "heavy condensed sans with a script accent",
    layout: "dish as hero, headline above, price badge and order details below", bestFor: ["food", "restaurant", "drinks", "catering", "promo"] },
  { id: "kinetic-type", name: "Typographic",
    look: "type-led poster: the words themselves are the image — huge, cropped, layered letters with tight rhythm",
    palette: "two-colour, high contrast (black and orange, or cream and red)", type: "extra-bold display sans, extreme size contrast",
    layout: "headline fills the frame, details tucked into a clean corner", bestFor: ["flyer", "event", "social", "music", "conference", "banner"] },
  { id: "monoline-mark", name: "Minimal mark",
    look: "minimal geometric logo: a simple memorable symbol built from circles and lines, perfect balance, works in one colour",
    palette: "one or two flat brand colours on white", type: "custom-feeling clean wordmark, balanced spacing",
    layout: "symbol plus wordmark lockup, centred, lots of space", bestFor: ["logo", "tech", "business", "startup"] },
  { id: "emblem-badge", name: "Classic emblem",
    look: "crafted emblem or badge logo: circular or shield form, strong detail that still reads small, heritage quality",
    palette: "deep classic colours (navy, maroon, forest) with gold or cream", type: "strong serif or slab with small caps",
    layout: "emblem centred with name curved or banded", bestFor: ["logo", "school", "church", "food", "club", "heritage"] },
  { id: "riso", name: "Riso print",
    look: "risograph poster: two or three flat ink colours overprinting with slight misregistration, visible grain, halftone photos, punchy and handmade",
    palette: "two brand inks (e.g. fluorescent pink + blue, or orange + teal) on off-white paper", type: "bold grotesk or condensed sans, slightly rough",
    layout: "big overlapping shapes and type, photo as a duotone halftone", bestFor: ["event", "music", "art", "youth", "culture", "flyer"] },
  { id: "bento", name: "Bento grid",
    look: "bento-box layout: rounded tiles of different sizes, each holding one idea (stat, photo, feature, CTA), clean and modern",
    palette: "light neutral background with tiles in brand colour, white and one dark", type: "clean geometric sans, big numbers",
    layout: "4–6 rounded tiles in a tidy grid, headline tile largest", bestFor: ["tech", "app", "features", "recap", "education", "social"] },
  { id: "doodle", name: "Doodle & sketch",
    look: "hand-drawn doodles, arrows, scribbled underlines and sticky-note accents around a real photo or bold type; friendly and human",
    palette: "white or cream with brand colour doodles and one marker-yellow highlight", type: "bold sans plus a handwritten accent",
    layout: "photo or headline centre, doodles pointing at the key message", bestFor: ["education", "creators", "tips", "kids", "social"] },
  { id: "brutalist", name: "Neo-brutal editorial",
    look: "raw editorial brutalism: thick rules, big boxed text, visible grid, stark black on a single loud colour, intentionally blunt",
    palette: "one loud brand colour + black + white", type: "heavy grotesk, uppercase labels, monospace details",
    layout: "hard grid with boxed blocks and huge type", bestFor: ["agency", "fashion", "music", "tech", "statement"] },
  { id: "retro", name: "Retro & vintage",
    look: "retro print ad: warm faded colours, subtle paper texture, rounded retro type, sunburst or badge shapes, nostalgic charm",
    palette: "mustard, burnt orange, cream, teal, brown", type: "rounded retro display (e.g. bold serif or soft sans) with small caps",
    layout: "badge or sunburst centrepiece, classic centred hierarchy", bestFor: ["food", "drinks", "barbershop", "events", "heritage"] },
  { id: "dithered", name: "Dithered tech",
    look: "pixel dithering and halftone gradients on dark, retro-computer meets modern tech, crisp mono details",
    palette: "near-black with one electric brand colour", type: "grotesk headline with monospace labels",
    layout: "dithered hero image or shape, headline left, small data labels", bestFor: ["tech", "gaming", "crypto", "music", "launch"] },
];

/** Output formats per category: exact SVG canvas size per format. */
export const DIY_FORMATS: Record<string, { label: string; w: number; h: number; brief: string }> = {
  logo: { label: "logo", w: 1080, h: 1080, brief: "a professional logo (symbol + wordmark lockup) presented flat and centred on a plain light background with generous space. Only the brand name and optional tagline as text. No mockups" },
  flyer: { label: "flyer", w: 1080, h: 1350, brief: "a print and WhatsApp-ready promotional flyer" },
  social: { label: "social media post", w: 1080, h: 1080, brief: "a scroll-stopping Instagram/Facebook feed post" },
  story: { label: "status / story", w: 1080, h: 1920, brief: "a WhatsApp status / Instagram story; keep all text between y=250 and y=1650 (safe area)" },
  card: { label: "business card", w: 1050, h: 600, brief: "the front of a business card (flat, not a mockup), all text at least 40px inside the edges" },
  banner: { label: "banner", w: 1920, h: 1080, brief: "a wide banner / billboard / web header readable from a distance" },
  invite: { label: "event invitation", w: 1080, h: 1350, brief: "an elegant event invitation card" },
  thumbnail: { label: "YouTube thumbnail", w: 1280, h: 720, brief: "a high-click YouTube thumbnail with 3–5 huge words maximum and a strong focal point" },
};

/** Fonts the designer may use (embedded into every SVG so it renders identically everywhere). */
export const DIY_FONTS: Record<string, string> = {
  "Inter": "400;600;800", "Plus Jakarta Sans": "400;600;800", "Poppins": "400;600;800", "Montserrat": "400;600;800;900",
  "Space Grotesk": "400;700", "Syne": "600;800", "Bebas Neue": "400", "Anton": "400", "Archivo Black": "400",
  "Playfair Display": "400;700;900", "DM Serif Display": "400", "Cormorant Garamond": "500;700", "Fraunces": "400;700;900",
  "Great Vibes": "400", "Pacifico": "400",
};
