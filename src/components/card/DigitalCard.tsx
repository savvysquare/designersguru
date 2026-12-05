import { forwardRef, useEffect, useState } from "react";
import QRCode from "qrcode";
import { RotateCcw, Wifi } from "lucide-react";
import { formatNaira, type CardMember } from "@/lib/card";

type Member = Pick<CardMember, "business_name" | "card_code" | "tier">;

// All sizes use container-width units (cqw), so the card keeps identical
// proportions on a phone, a desktop and in the downloaded image.
const wrap = "w-full [container-type:inline-size]";
const shell = "relative aspect-[1.586/1] w-full overflow-hidden rounded-[4.5cqw]";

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

type FaceProps = { member: Member; balance?: number; showBalance?: boolean; qr: string };

export function CardFront({ member, balance = 0, showBalance = true }: Omit<FaceProps, "qr">) {
  const code = member.card_code || "GURU-PENDING";
  return (
    <div className={wrap}><div className={`${shell} bg-[#141414] text-white`}>
      <div className="absolute -right-[14cqw] -top-[18cqw] h-[56cqw] w-[56cqw] rounded-full border-[10cqw] border-[#ea782e]/25" />
      <div className="absolute -bottom-[26cqw] left-[18cqw] h-[48cqw] w-[48cqw] rounded-full border-[7cqw] border-[#ea782e]/10" />
      <div className="relative flex h-full flex-col justify-between p-[6cqw]">
        <div className="flex items-start justify-between gap-[2cqw]">
          <div>
            <p className="font-display text-[5cqw] font-extrabold leading-none tracking-tight">Guru<span className="text-[#ea782e]"> Designers</span></p>
            <p className="mt-[1.6cqw] font-mono text-[2.2cqw] uppercase tracking-[0.25em] text-white/60">Membership credit</p>
          </div>
          <span className="rounded-full border border-[#ea782e]/60 bg-[#ea782e]/10 px-[2.6cqw] py-[0.9cqw] font-mono text-[2.4cqw] font-bold uppercase leading-none tracking-[0.18em] text-[#ea782e]">{member.tier}</span>
        </div>
        {showBalance ? (
          <div>
            <p className="font-mono text-[2.2cqw] uppercase tracking-[0.2em] text-white/55">Available credit</p>
            <p className="mt-[1cqw] font-mono text-[8.5cqw] font-semibold leading-none tracking-[-0.04em]">{formatNaira(balance)}</p>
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

export function CardBack({ member, qr }: Pick<FaceProps, "member" | "qr">) {
  const code = member.card_code || "GURU-PENDING";
  return (
    <div className={wrap}><div className={`${shell} border border-black/10 bg-white text-[#141414]`}>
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

/**
 * Hidden, flat copies of both faces used for "Download my card", so the
 * downloaded image is exactly the card members see (front + back).
 */
export const PrintableCardFaces = forwardRef<HTMLDivElement, { member: Member }>(function PrintableCardFaces({ member }, ref) {
  const qr = useQr(member.card_code);
  return (
    <div aria-hidden className="pointer-events-none fixed -left-[10000px] top-0 w-[856px]">
      <div ref={ref} className="flex flex-col gap-10 bg-[#f4f2ef] p-10">
        <CardFront member={member} showBalance={false} />
        <CardBack member={member} qr={qr} />
      </div>
    </div>
  );
});
