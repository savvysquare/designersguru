import { CreditCard, FileImage, MonitorPlay, PartyPopper, PenTool, RectangleHorizontal, Smartphone, Square, type LucideIcon } from "lucide-react";

/** What people can design on /diy. Keys must match DIY_FORMATS in supabase/functions/_shared/diy-styles.ts. */
export type DiyKind = { key: string; label: string; hint: string; icon: LucideIcon; message: string; messagePh: string; details: boolean; detailsPh?: string; aspect: string };

export const DIY_KINDS: DiyKind[] = [
  { key: "flyer", label: "Flyer", hint: "Print & WhatsApp", icon: FileImage, message: "What should people know or do?", messagePh: "e.g. Grand opening — 20% off all hair services this Saturday", details: true, detailsPh: "Date, time, venue, price, phone number, Instagram handle…", aspect: "aspect-[4/5]" },
  { key: "social", label: "Social post", hint: "Instagram & Facebook", icon: Square, message: "What's the post about?", messagePh: "e.g. New arrivals are in — order before Friday", details: true, detailsPh: "Price, phone, handle, website…", aspect: "aspect-square" },
  { key: "story", label: "Status / Story", hint: "WhatsApp & IG", icon: Smartphone, message: "What's the status about?", messagePh: "e.g. We deliver anywhere in Osogbo today", details: true, detailsPh: "Price, phone, handle…", aspect: "aspect-[9/16]" },
  { key: "logo", label: "Logo", hint: "Your brand mark", icon: PenTool, message: "Tagline (optional)", messagePh: "e.g. Taste the difference", details: false, aspect: "aspect-square" },
  { key: "card", label: "Business card", hint: "Front design", icon: CreditCard, message: "Name & title on the card", messagePh: "e.g. Adaeze Okafor — Creative Director", details: true, detailsPh: "Phone, email, address, website…", aspect: "aspect-[7/4]" },
  { key: "banner", label: "Banner", hint: "Billboard & web", icon: RectangleHorizontal, message: "Main message on the banner", messagePh: "e.g. Admission ongoing for 2027/2028 session", details: true, detailsPh: "Phone, address, website…", aspect: "aspect-video" },
  { key: "invite", label: "Invitation", hint: "Events & parties", icon: PartyPopper, message: "What's the occasion?", messagePh: "e.g. Tolu & Kemi's wedding / Mum's 60th birthday", details: true, detailsPh: "Date, time, venue, dress code, RSVP…", aspect: "aspect-[4/5]" },
  { key: "thumbnail", label: "Thumbnail", hint: "YouTube", icon: MonitorPlay, message: "Video title", messagePh: "e.g. I tried 5 Lagos street foods under ₦5,000", details: false, aspect: "aspect-video" },
];

export const DIY_MOODS = ["Bold & modern", "Elegant & premium", "Fun & playful", "Clean & trustworthy", "Afro-modern", "Festive", "Calm & natural"];
export const DIY_AUDIENCES = ["Everyone", "Young people", "Professionals", "Parents & families", "Students", "Church / mosque", "Women", "Luxury buyers"];

export type DiyOption = { title: string; why: string; style: string; spec: string; art?: string | null; url: string; w: number; h: number };
export type DiyResult = { id: string; kind: string; copy: { brand: string; headline: string; subline: string; details: string[]; cta: string }; roles?: { name: string; role: string }[]; options: DiyOption[]; remaining?: number };

/** Shrink an image in the browser before upload (fast uploads on mobile data). Keeps PNG for logos (transparency). */
export async function shrinkImage(file: File, max = 1600, keepPng = false): Promise<Blob> {
  if (!file.type.startsWith("image/")) return file;
  // SVG and anything createImageBitmap can't read: draw through an <img> (SVG logos become PNG, which the engine can see).
  const bmp: ImageBitmap | HTMLImageElement | null = file.type === "image/svg+xml" ? await loadImg(URL.createObjectURL(file), 1024) : await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  if (file.type === "image/svg+xml") keepPng = true;
  const bw = (bmp as HTMLImageElement).naturalWidth || bmp.width, bh = (bmp as HTMLImageElement).naturalHeight || bmp.height;
  const scale = file.type === "image/svg+xml" ? max / Math.max(bw, bh) : Math.min(1, max / Math.max(bw, bh));
  const c = document.createElement("canvas");
  c.width = Math.round(bw * scale); c.height = Math.round(bh * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  const type = keepPng || file.type === "image/png" ? "image/png" : "image/jpeg";
  return await new Promise((res) => c.toBlob((b) => res(b || file), type, 0.88));
}

function loadImg(src: string, fallbackSize: number): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => { if (!img.naturalWidth) { img.width = fallbackSize; img.height = fallbackSize; } res(img); };
    img.onerror = () => res(null);
    img.src = src;
  });
}

/** Renders a finished SVG design to a crisp PNG (2× size) for WhatsApp, Instagram and printing. */
export async function svgToPng(url: string, w: number, h: number, scale = 2): Promise<Blob> {
  const text = await (await fetch(url)).text();
  const src = URL.createObjectURL(new Blob([text], { type: "image/svg+xml" }));
  const img = await loadImg(src, w);
  if (!img) throw new Error("render failed");
  const c = document.createElement("canvas");
  c.width = w * scale; c.height = h * scale;
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(src);
  return await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("render failed"))), "image/png"));
}
