import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import { LogoMark } from "@/components/site/Logo";
import QRCode from "qrcode";
import { RotateCcw, Wifi } from "lucide-react";
import { type CardMember } from "@/lib/card";
import { money } from "@/lib/locale";

type Member = Pick<CardMember, "business_name" | "card_code" | "tier">;

// All sizes use container-width units (cqw), so the card keeps identical
// proportions on a phone, a desktop and in the downloaded image.
const wrap = "w-full [container-type:inline-size]";
const shell = "relative aspect-[1.586/1] w-full overflow-hidden rounded-[4.5cqw]";
// Print files: square trim edge (the plastic is die-cut with rounded corners) and artwork allowed to run into the bleed.
const printShell = "relative aspect-[1.586/1] w-full";

function useQr(code: string | null) {
  const [qr, setQr] = useState("");
  useEffect(() => {
    if (!code) return;
    QRCode.toDataURL(`${window.location.origin}/card/${code}`, { width: 600, margin: 1, errorCorrectionLevel: "H" })
      .then(setQr)
      .catch(() => setQr(""));
  }, [code]);
  return qr;
}

type FaceProps = { member: Member; balance?: number; showBalance?: boolean; qr: string; print?: boolean };

export function CardFront({ member, balance = 0, showBalance = true, print = false }: Omit<FaceProps, "qr">) {
  const code = member.card_code || "GURU-PENDING";
  return (
    <div className={wrap}><div className={`${print ? printShell : shell} bg-[#141414] text-white`}>
      <div className="absolute -right-[14cqw] -top-[18cqw] h-[56cqw] w-[56cqw] rounded-full border-[10cqw] border-[#ea782e]/25" />
      <div className="absolute -bottom-[26cqw] left-[18cqw] h-[48cqw] w-[48cqw] rounded-full border-[7cqw] border-[#ea782e]/10" />
      <div className="relative flex h-full flex-col justify-between p-[6cqw]">
        <div className="flex items-start justify-between gap-[2cqw]">
          <div>
            <p className="flex items-center gap-[1.8cqw] font-display text-[5cqw] font-extrabold leading-none tracking-tight"><LogoMark className="h-[7cqw] w-[7cqw]" /><span>Guru<span className="text-[#ea782e]"> Designers</span></span></p>
            <p className="mt-[1.6cqw] font-mono text-[2.2cqw] uppercase tracking-[0.25em] text-white/60">Membership credit</p>
          </div>
          <span className="rounded-full border border-[#ea782e]/60 bg-[#ea782e]/10 px-[2.6cqw] py-[0.9cqw] font-mono text-[2.4cqw] font-bold uppercase leading-none tracking-[0.18em] text-[#ea782e]">{member.tier}</span>
        </div>
        {showBalance ? (
          <div>
            <p className="font-mono text-[2.2cqw] uppercase tracking-[0.2em] text-white/55">Available credit</p>
            <p className="mt-[1cqw] font-mono text-[8.5cqw] font-semibold leading-none tracking-[-0.04em]">{money(balance)}</p>
          </div>
        ) : <div />}
        <div className="flex items-end justify-between gap-[3cqw]">
          <div className="min-w-0">
            <p className="truncate text-[3.6cqw] font-extrabold uppercase leading-tight tracking-wide">{member.business_name}</p>
            <p className="mt-[1cqw] font-mono text-[3cqw] tracking-[0.14em] text-white/75">{code}</p>
          </div>
          <Wifi className="h-[5cqw] w-[5cqw] shrink-0 rotate-90 text-white/60" />
        </div>
      </div>
    </div></div>
  );
}

export function CardBack({ member, qr, print = false }: Pick<FaceProps, "member" | "qr" | "print">) {
  const code = member.card_code || "GURU-PENDING";
  return (
    <div className={wrap}><div className={`${print ? printShell : `${shell} border border-black/10`} bg-white text-[#141414]`}>
      <div className="flex h-full items-center gap-[5cqw] p-[6cqw]">
        <div className="flex aspect-square h-full shrink-0 items-center justify-center rounded-[3cqw] bg-white">
          {qr ? <img src={qr} alt={`QR code for ${code}`} className="h-full w-full" /> : <div className="h-full w-full rounded-[3cqw] bg-black/5" />}
        </div>
        <div className="min-w-0 text-[2.7cqw] leading-relaxed">
          <p className="text-[3.6cqw] font-extrabold leading-tight">Scan to open your Guru Card</p>
          <p className="mt-[1cqw] font-mono text-[3cqw] font-semibold tracking-[0.1em]">{code}</p>
          <p className="mt-[3cqw]">Support: +234 814 189 4696</p>
          <p>+234 906 198 9669</p>
          <p>IG @wearegurudesigners</p>
          <p className="mt-[2.5cqw] text-[2.1cqw] leading-snug text-black/50">Credit for Guru Designers services only. Not a bank card. Keep your PIN private.</p>
        </div>
      </div>
    </div></div>
  );
}

type Props = { member: Member; balance: number; flippable?: boolean };

/** On-screen card. Tap to flip between the front and the QR back. */
export const DigitalCard = forwardRef<HTMLDivElement, Props>(function DigitalCard({ member, balance, flippable = true }, ref) {
  const [flipped, setFlipped] = useState(false);
  const qr = useQr(member.card_code);
  if (!flippable) return <div ref={ref}><CardFront member={member} balance={balance} /></div>;
  return (
    <div ref={ref}>
      <button
        type="button"
        onClick={() => setFlipped((v) => !v)}
        aria-label={flipped ? "Show card front" : "Show card back with QR code"}
        className="relative block w-full rounded-[22px] text-left shadow-2xl shadow-black/15 [perspective:1600px]"
      >
        <div className={`relative w-full transition-transform duration-700 [transform-style:preserve-3d] ${flipped ? "[transform:rotateY(180deg)]" : ""}`}>
          <div className="[backface-visibility:hidden]"><CardFront member={member} balance={balance} /></div>
          <div className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]"><CardBack member={member} qr={qr} /></div>
        </div>
      </button>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-muted-foreground"><RotateCcw className="h-3.5 w-3.5" /> Tap the card to {flipped ? "see the front" : "see the QR code"}</p>
    </div>
  );
});

/*
 * Print-ready files for a standard plastic card (CR80 / ISO 7810 ID-1):
 * trim 85.6 × 54 mm, plus 3 mm bleed on every side = 91.6 × 60 mm,
 * rendered at 300 dpi = 1082 × 709 px. Text stays inside the 3 mm safe zone.
 */
const MM = 300 / 25.4; // px per mm at 300 dpi
const BLEED_W = Math.round(91.6 * MM); // 1082
const BLEED_H = Math.round(60 * MM);   // 709
const TRIM_W = Math.round(85.6 * MM);  // 1011
const SCALE = 2; // render at half size, capture at 2x

function BleedFrame({ bg, children }: { bg: string; children: ReactNode }) {
  return (
    <div style={{ width: BLEED_W / SCALE, height: BLEED_H / SCALE, background: bg }} className="relative flex items-center justify-center overflow-hidden">
      <div style={{ width: TRIM_W / SCALE }}>{children}</div>
    </div>
  );
}

export type PrintFaceRefs = { front: HTMLDivElement | null; back: HTMLDivElement | null };

/** Hidden, flat, full-bleed faces used to export print files. */
export const PrintableCardFaces = forwardRef<PrintFaceRefs, { member: Member }>(function PrintableCardFaces({ member }, ref) {
  const qr = useQr(member.card_code);
  const refs = useRef<PrintFaceRefs>({ front: null, back: null });
  useImperativeHandle(ref, () => refs.current, []);
  return (
    <div aria-hidden className="pointer-events-none fixed -left-[10000px] top-0 flex flex-col gap-4">
      <div ref={(el) => { refs.current.front = el; }}><BleedFrame bg="#141414"><CardFront member={member} showBalance={false} print /></BleedFrame></div>
      <div ref={(el) => { refs.current.back = el; }}><BleedFrame bg="#ffffff"><CardBack member={member} qr={qr} print /></BleedFrame></div>
    </div>
  );
});

// --- PNG helpers: stamp 300 dpi into the file so print shops read the right physical size.
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (bytes: Uint8Array) => { let c = 0xffffffff; for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function withDpi(png: Uint8Array, dpi: number) {
  const ppm = Math.round(dpi / 0.0254);
  const chunk = new Uint8Array(21); const view = new DataView(chunk.buffer);
  view.setUint32(0, 9); chunk.set([0x70, 0x48, 0x59, 0x73], 4); // "pHYs"
  view.setUint32(8, ppm); view.setUint32(12, ppm); chunk[16] = 1;
  view.setUint32(17, crc32(chunk.subarray(4, 17)));
  const ihdrEnd = 8 + 25; // signature + IHDR chunk
  const out = new Uint8Array(png.length + chunk.length);
  out.set(png.subarray(0, ihdrEnd)); out.set(chunk, ihdrEnd); out.set(png.subarray(ihdrEnd), ihdrEnd + chunk.length);
  return out;
}

async function faceToPng(el: HTMLElement) {
  const html2canvas = (await import("html2canvas")).default;
  const canvas = await html2canvas(el, { scale: SCALE, useCORS: true, backgroundColor: null, logging: false });
  const blob: Blob = await new Promise((res) => canvas.toBlob((b) => res(b as Blob), "image/png"));
  return new Blob([withDpi(new Uint8Array(await blob.arrayBuffer()), 300)], { type: "image/png" });
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Downloads FRONT and BACK print files (91.6×60 mm incl. 3 mm bleed, 300 dpi). */
export async function downloadPrintFiles(refs: PrintFaceRefs | null, name: string) {
  if (!refs?.front || !refs?.back) throw new Error("Card is still loading. Try again in a moment.");
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "guru-card";
  const front = await faceToPng(refs.front);
  const back = await faceToPng(refs.back);
  save(front, `${slug}-card-FRONT-CR80-300dpi-3mm-bleed.png`);
  await new Promise((r) => setTimeout(r, 600));
  save(back, `${slug}-card-BACK-CR80-300dpi-3mm-bleed.png`);
}
