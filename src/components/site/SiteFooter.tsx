import { CONTACT, PRODUCTS, START_LINKS, STUDIO_LINKS } from "@/lib/site";
import { Logo } from "@/components/site/Logo";

/** Shared footer for every Guru page. Links come from src/lib/site.ts. */
export function SiteFooter({ note }: { note?: string }) {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto max-w-7xl px-5 py-12 md:px-[60px]">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <a href="/" aria-label="Guru Designers home"><Logo markClassName="h-10 w-auto" textClassName="text-[24px]" /></a>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">Design that earns trust, credit that saves you money, and real people who make your posts travel.</p>
            <div className="mt-4 space-y-1.5 text-sm font-semibold">
              <a href={CONTACT.whatsapp} target="_blank" rel="noreferrer" className="block hover:text-primary">WhatsApp · {CONTACT.phones[1]}</a>
              <a href={`mailto:${CONTACT.email}`} className="block hover:text-primary">{CONTACT.email}</a>
              <a href={CONTACT.instagram} target="_blank" rel="noreferrer" className="block hover:text-primary">@wearegurudesigners</a>
            </div>
          </div>
          <FooterCol title="Products" links={PRODUCTS.filter((p) => p.key !== "studio").map((p) => ({ label: p.name, href: p.href }))} />
          <FooterCol title="Studio" links={STUDIO_LINKS} />
          <FooterCol title="Get started" links={START_LINKS} />
        </div>
        {note && <p className="mt-10 max-w-3xl text-xs leading-relaxed text-muted-foreground">{note}</p>}
        <div className="mt-10 flex flex-col gap-2 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Guru Designers. All rights reserved.</p>
          <p>Nigeria · Canada · United States</p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  return (
    <div>
      <p className="mb-4 text-xs font-bold uppercase tracking-wider text-foreground">{title}</p>
      <ul className="space-y-2.5">{links.map((l) => <li key={l.href + l.label}><a href={l.href} className="text-sm text-muted-foreground transition-colors hover:text-primary">{l.label}</a></li>)}</ul>
    </div>
  );
}
