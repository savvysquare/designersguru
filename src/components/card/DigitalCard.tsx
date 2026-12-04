import { forwardRef, useEffect, useState } from "react";
import QRCode from "qrcode";
import { CreditCard, Wifi } from "lucide-react";
import { formatNaira, type CardMember } from "@/lib/card";

type Props = { member: Pick<CardMember, "business_name" | "card_code" | "tier">; balance: number; printable?: boolean };

export const DigitalCard = forwardRef<HTMLDivElement, Props>(function DigitalCard({ member, balance, printable = false }, ref) {
  const [qr, setQr] = useState("");
  const code = member.card_code || "GURU-PENDING";
  useEffect(() => {
    if (!member.card_code) return;
    QRCode.toDataURL(`${window.location.origin}/card/${member.card_code}`, { width: 480, margin: 1, errorCorrectionLevel: "H" }).then(setQr).catch(() => setQr(""));
  }, [member.card_code]);
  const masked = code === "GURU-PENDING" ? code : `${code.slice(0, 5)}••••-${code.slice(-4)}`;

  return (
    <div ref={ref} className="relative aspect-[1.586/1] w-full overflow-hidden rounded-[26px] bg-foreground p-5 text-background shadow-2xl shadow-foreground/15 sm:p-7">
      <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full border-[44px] border-primary/25" />
      <div className="absolute -bottom-24 left-16 h-56 w-56 rounded-full border-[30px] border-primary/10" />
      <div className="relative flex h-full flex-col justify-between">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-display text-base font-extrabold tracking-tight sm:text-xl">Guru<span className="text-primary"> Designers</span></p>
            <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.25em] text-background/60 sm:text-[10px]">Membership credit</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-primary/40 bg-primary/15 px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-widest text-primary sm:text-[11px]">{member.tier}</span>
            <Wifi className="h-4 w-4 rotate-90 text-background/60" />
          </div>
        </div>
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-[8px] uppercase tracking-[0.2em] text-background/55 sm:text-[10px]">Available credit</p>
            <p className="mt-1 font-mono text-[clamp(1.45rem,6vw,2.65rem)] font-semibold tracking-[-0.06em] text-background">{formatNaira(balance)}</p>
          </div>
          {qr && <img src={qr} alt={`QR code for ${code}`} className="h-14 w-14 rounded-lg bg-background p-1 sm:h-20 sm:w-20" />}
        </div>
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-bold uppercase tracking-wide sm:text-base">{member.business_name}</p>
            <p className="mt-1 font-mono text-[10px] tracking-[0.12em] text-background/70 sm:text-sm">{printable ? code : masked}</p>
          </div>
          <CreditCard className="h-5 w-5 shrink-0 text-primary sm:h-6 sm:w-6" />
        </div>
      </div>
    </div>
  );
});
