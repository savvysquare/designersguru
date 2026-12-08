import { useEffect, useState } from "react";
import { Logo } from "@/components/site/Logo";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { PRODUCTS, STUDIO_LINKS } from "@/lib/site";

const desktopLinks = [
  ...STUDIO_LINKS.filter((l) => ["Services", "Work", "About"].includes(l.label)),
  ...PRODUCTS.filter((p) => p.key !== "studio").map((p) => ({ label: p.label, href: p.href })),
];

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`fixed left-0 right-0 top-0 z-50 transition-all duration-300 ${scrolled || isOpen ? "border-b border-border bg-white/90 py-3 shadow-sm backdrop-blur-md" : "bg-transparent py-5"}`}>
      <nav className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-6 md:px-[60px]">
        <a href="/" aria-label="Guru Designers home" className="min-w-0"><Logo markClassName="h-8 w-auto sm:h-9" textClassName="text-[19px] sm:text-[22px]" /></a>

        <div className="hidden items-center gap-7 lg:flex">
          {desktopLinks.map((link) => (
            <a key={link.label} href={link.href} className="whitespace-nowrap text-[14px] font-semibold text-muted-foreground transition-colors duration-200 hover:text-foreground">
              {link.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <a href="/#contact" className="hidden h-10 items-center justify-center whitespace-nowrap rounded-full bg-primary px-5 text-[14px] font-bold text-primary-foreground transition-all hover:scale-[1.02] hover:bg-primary/90 sm:inline-flex">
            Book a free call
          </a>
          <button onClick={() => setIsOpen(!isOpen)} aria-label={isOpen ? "Close menu" : "Open menu"} aria-expanded={isOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-secondary lg:hidden">
            {isOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {isOpen && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden border-b border-border bg-white lg:hidden">
            <div className="mx-auto max-w-7xl space-y-5 px-6 py-5 md:px-[60px]">
              <div className="grid gap-2 sm:grid-cols-2">
                {PRODUCTS.filter((p) => p.key !== "studio").map((p) => (
                  <a key={p.key} href={p.href} onClick={() => setIsOpen(false)} className="flex items-center gap-3 rounded-2xl bg-secondary/60 p-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pastel-orange"><p.icon className="h-4 w-4 text-primary" /></span>
                    <span className="min-w-0"><span className="block text-sm font-bold">{p.name}</span><span className="block truncate text-xs text-muted-foreground">{p.blurb}</span></span>
                  </a>
                ))}
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {STUDIO_LINKS.map((link) => <a key={link.label} href={link.href} onClick={() => setIsOpen(false)} className="text-base font-semibold text-foreground">{link.label}</a>)}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <a href="/#contact" onClick={() => setIsOpen(false)} className="rounded-full bg-primary py-3 text-center text-sm font-bold text-primary-foreground">Book a free call</a>
                <a href="/brief" onClick={() => setIsOpen(false)} className="rounded-full border border-border py-3 text-center text-sm font-bold">Send a brief</a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

export default Navbar;
