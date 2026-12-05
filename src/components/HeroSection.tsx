import { motion } from "framer-motion";

const HeroSection = () => {
  return (
    <section id="home" className="pt-28 pb-16 px-6 md:px-[60px]">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-[1fr_1fr] gap-12 lg:gap-24 items-start">
        {/* Left Side: Massive Typography */}
        <div className="flex flex-col items-start">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="tag-label bg-pastel-orange text-primary mb-8"
          >
            Senior design studio
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1 }}
            className="text-[52px] leading-[1.05] md:text-[80px] lg:text-[100px] font-black tracking-[-0.04em] text-foreground mb-6"
          >
            Designs that <br /> <span className="text-primary">work.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.15 }}
            className="text-lg md:text-xl text-foreground/70 font-medium leading-relaxed max-w-xl mb-8"
          >
            Your work is good. Your brand should prove it in 8 seconds. We build the brand, the website
            and the systems behind it — so customers trust you sooner and pay you what you're worth.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto"
          >
            <a href="#contact" className="btn-primary">
              Book my free strategy call
            </a>
            <a href="#works" className="btn-outline">
              See the work
            </a>
          </motion.div>
          <p className="mt-4 text-sm font-medium text-foreground/55">Free 20 minutes · You leave with 3 specific fixes, even if we never work together.</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {[["Guru Card", "/card", "Save up to 12%"], ["Guru Boost", "/boost", "Real engagement"], ["Guru Earn", "/earn", "Get paid to engage"]].map(([name, href, hint]) => (
              <a key={href} href={href} className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-3.5 py-2 text-xs font-bold transition-colors hover:border-primary">{name}<span className="font-medium text-foreground/50">· {hint}</span></a>
            ))}
          </div>
        </div>

        {/* Right Side: Pastel Proof Cards Grid */}
        <div className="grid grid-cols-2 gap-4 w-full pt-8 lg:pt-0">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="bg-pastel-orange aspect-square rounded-[24px] p-6 md:p-8 flex flex-col overflow-hidden"
          >
            <span className="font-mono text-sm text-primary font-semibold mb-8 block">01</span>
            <div>
              <p className="text-base md:text-xl font-bold leading-tight mb-2">30+</p>
              <p className="text-sm md:text-base font-medium text-foreground/70">Sites and brands shipped</p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.4 }}
            className="bg-pastel-sand aspect-square rounded-[24px] p-6 md:p-8 flex flex-col overflow-hidden"
          >
            <span className="font-mono text-sm text-foreground/50 font-semibold mb-8 block">02</span>
            <div>
              <p className="text-base md:text-xl font-bold leading-tight mb-2">Senior team</p>
              <p className="text-sm md:text-base font-medium text-foreground/70">No junior bench.</p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.5 }}
            className="col-span-2 bg-pastel-gray rounded-[24px] p-6 md:p-8 flex flex-col overflow-hidden"
          >
            <span className="font-mono text-sm text-foreground/50 font-semibold mb-8 block">03</span>
            <div>
              <p className="text-base md:text-xl font-bold leading-tight mb-2">Built for founders</p>
              <p className="text-sm md:text-base font-medium text-foreground/70">
                Brand, web and automation in one studio — so you are not managing three vendors.
              </p>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
