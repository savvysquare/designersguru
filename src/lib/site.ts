import { CreditCard, Megaphone, Palette, Smartphone, Wand2, type LucideIcon } from "lucide-react";

/*
 * Single source of truth for site navigation. Every header, footer and menu reads from here,
 * so adding a page or product means updating this file once (see docs/SITE_STRUCTURE.md).
 */

export type SiteLink = { label: string; href: string };
export type Product = SiteLink & { key: "studio" | "diy" | "card" | "boost" | "earn"; name: string; blurb: string; icon: LucideIcon; match: (path: string) => boolean };

export const PRODUCTS: Product[] = [
  { key: "studio", name: "Guru Designers", label: "Studio", href: "/", blurb: "Brand, websites and AI systems", icon: Palette, match: (p) => p === "/" || p.startsWith("/brief") },
  { key: "diy", name: "Guru DIY", label: "DIY", href: "/diy", blurb: "Brief in, four finished designs out", icon: Wand2, match: (p) => p.startsWith("/diy") },
  { key: "card", name: "Guru Card", label: "Guru Card", href: "/card", blurb: "Prepaid credit — up to 12% off every service", icon: CreditCard, match: (p) => p.startsWith("/card") },
  { key: "boost", name: "Guru Boost", label: "Boost", href: "/boost", blurb: "Real people engage with your posts", icon: Megaphone, match: (p) => p.startsWith("/boost") },
  { key: "earn", name: "Guru Earn", label: "Earn", href: "/earn", blurb: "Get paid to engage with real brands", icon: Smartphone, match: (p) => p.startsWith("/earn") },
];

export const STUDIO_LINKS: SiteLink[] = [
  { label: "Services", href: "/#services" },
  { label: "Work", href: "/#works" },
  { label: "Process", href: "/#process" },
  { label: "Results", href: "/#results" },
  { label: "About", href: "/#about" },
  { label: "FAQ", href: "/#faq" },
];

export const START_LINKS: SiteLink[] = [
  { label: "Book a free strategy call", href: "/#contact" },
  { label: "Design it yourself in one click", href: "/diy" },
  { label: "Send a project brief", href: "/brief" },
  { label: "Get a Guru Card", href: "/card#apply" },
  { label: "Price a Boost campaign", href: "/boost" },
  { label: "Join Guru Earn", href: "/earn" },
];

export const CONTACT = {
  email: "hello@designers.guru",
  whatsapp: "https://wa.me/2349061989669",
  phones: ["+234 814 189 4696", "+234 906 198 9669"],
  instagram: "https://instagram.com/wearegurudesigners",
};
