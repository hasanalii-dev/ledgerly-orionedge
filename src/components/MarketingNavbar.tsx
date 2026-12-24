import { Link, useLocation } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ArrowRight, BookOpen, CreditCard, Info, Mail, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

const navLinks = [
  { name: "About", to: "/about", hint: "Our story & mission", icon: Info },
  { name: "Pricing", to: "/pricing", hint: "Plans & beta access", icon: CreditCard },
  { name: "Security", to: "/security", hint: "Encryption & data safety", icon: ShieldCheck },
  { name: "Docs", to: "/docs", hint: "Guides & references", icon: BookOpen },
  { name: "Contact", to: "/contact", hint: "Reach our team", icon: Mail },
];

export function MarketingNavbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 36);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobileMenuOpen]);

  return (
    <>
      <header
        className={cn(
          "fixed top-0 inset-x-0 z-[100] flex justify-center pointer-events-none transition-[padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
          isScrolled ? "pt-3 px-4" : "pt-0 px-0"
        )}
      >
        <div
          className={cn(
            "relative w-full pointer-events-auto mx-auto transition-[max-width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
            isScrolled ? "max-w-[208px] md:max-w-[44rem]" : "max-w-full"
          )}
        >
          <div
            className={cn(
              "flex items-center justify-between w-full relative overflow-hidden transition-[padding,border-radius,background-color,box-shadow,border-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
              isScrolled
                ? "rounded-full px-3 md:px-5 py-1.5 md:py-2 border border-white/[0.09] shadow-[0_18px_46px_rgba(0,0,0,0.82)]"
                : "rounded-none px-5 md:px-10 py-4 bg-transparent border-b border-transparent"
            )}
            style={
              isScrolled
                ? {
                    background:
                      "linear-gradient(135deg, rgba(10,14,12,0.68) 0%, rgba(5,8,7,0.78) 100%)",
                    backdropFilter: "url(#liquid-lens-bar) blur(2px) saturate(150%) contrast(1.06) brightness(0.68)",
                    WebkitBackdropFilter: "blur(6px) saturate(150%) brightness(0.68)",
                  }
                : undefined
            }
          >
            {/* Brand Logo */}
            <Link to="/" className="flex items-center gap-2 hover:opacity-85 transition-opacity relative z-10 shrink-0">
              <img
                src="/side-bar-logo.png"
                alt="Capient"
                className={cn(
                  "w-auto object-contain transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                  isScrolled ? "h-7" : "h-8"
                )}
              />
              {!isScrolled && (
                <span className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-sm tracking-tight text-white">
                  Capient
                </span>
              )}
            </Link>

            {/* Desktop Links */}
            <nav className="hidden md:flex items-center gap-1.5 text-sm font-['Questrial',_sans-serif] text-white/80 relative z-10">
              {navLinks.map((link) => {
                const isActive = link.to && location.pathname === link.to;
                return (
                  <Link
                    key={link.name}
                    to={link.to}
                    className={cn(
                      "press relative px-3.5 py-1.5 rounded-full transition-colors duration-200 hover:text-white",
                      isActive ? "text-white font-semibold" : "hover:bg-white/[0.08]"
                    )}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="marketingNavActivePill"
                        className="liquid-glass absolute inset-0 rounded-full pointer-events-none z-0"
                        transition={{ type: "spring", stiffness: 460, damping: 34 }}
                      />
                    )}
                    <span className="relative z-10">{link.name}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Desktop CTAs & Glass Menu / Close Pill */}
            <div className="flex items-center gap-2 relative z-10">
              <Link to="/auth">
                <Button
                  variant="ghost"
                  size="sm"
                  className="liquid-glass press hidden md:inline-flex text-white/90 hover:text-white rounded-full font-['Samsung_Sharp_Sans',_sans-serif] font-bold px-4 border-0"
                >
                  Sign in
                </Button>
              </Link>
              <Link to="/auth">
                <Button
                  size="sm"
                  className="press hidden md:inline-flex rounded-full bg-[#3DDC97] text-black font-['Samsung_Sharp_Sans',_sans-serif] font-bold hover:bg-[#3DDC97]/90 hover:scale-105 transition-all"
                >
                  Join Beta
                </Button>
              </Link>

              {/* Liquid Glass Menu / Close Pill Trigger */}
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
                aria-expanded={isMobileMenuOpen}
                className={cn(
                  "liquid-glass press md:hidden group relative z-[101] flex items-center gap-2 rounded-full outline-none cursor-pointer transition-colors duration-200",
                  isScrolled ? "h-8 pl-3 pr-2.5" : "h-9 pl-3.5 pr-3",
                  isMobileMenuOpen ? "text-[#3DDC97]" : "text-white"
                )}
              >
                <span className="text-[11px] font-['Samsung_Sharp_Sans',_sans-serif] font-bold tracking-tight">
                  {isMobileMenuOpen ? "Close" : "Menu"}
                </span>
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <motion.line
                    x1="5"
                    x2="19"
                    y1="7"
                    y2="7"
                    animate={
                      isMobileMenuOpen
                        ? { x1: 6, x2: 18, y1: 6, y2: 18 }
                        : { x1: 6, x2: 19, y1: 7, y2: 7 }
                    }
                    transition={{ type: "spring", stiffness: 520, damping: 30 }}
                  />
                  <motion.line
                    x1="4"
                    x2="15"
                    y1="12"
                    y2="12"
                    animate={
                      isMobileMenuOpen
                        ? { x1: 12, x2: 12, opacity: 0 }
                        : { x1: 5, x2: 15, opacity: 0.75 }
                    }
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  />
                  <motion.line
                    x1="8"
                    x2="19"
                    y1="17"
                    y2="17"
                    animate={
                      isMobileMenuOpen
                        ? { x1: 6, x2: 18, y1: 18, y2: 6 }
                        : { x1: 9, x2: 19, y1: 17, y2: 17 }
                    }
                    transition={{ type: "spring", stiffness: 520, damping: 30 }}
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Proper Dark Liquid Glass Mobile Menu Sheet */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 z-[90] bg-black/65 backdrop-blur-[4px] md:hidden"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: -14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: -10 }}
              transition={{ type: "spring", stiffness: 440, damping: 32, mass: 0.85 }}
              style={{ transformOrigin: "top center" }}
              className={cn(
                "fixed inset-x-4 z-[95] mx-auto max-w-sm md:hidden font-['Questrial',_sans-serif]",
                isScrolled ? "top-[66px]" : "top-[72px]"
              )}
            >
              <div
                className="liquid-glass-dark relative overflow-hidden rounded-[26px] p-3.5 border border-white/[0.09] shadow-[0_28px_70px_rgba(0,0,0,0.88)]"
                style={{
                  background:
                    "linear-gradient(155deg, rgba(10,14,12,0.78) 0%, rgba(4,7,6,0.88) 100%)",
                  backdropFilter: "blur(14px) saturate(160%) brightness(0.86)",
                  WebkitBackdropFilter: "blur(14px) saturate(160%) brightness(0.86)",
                }}
              >
                {/* Menu Header */}
                <div className="flex items-center justify-between px-2 pb-2.5 mb-2 border-b border-white/[0.08]">
                  <span className="text-[11px] font-['Samsung_Sharp_Sans',_sans-serif] font-bold uppercase tracking-[0.18em] text-white/55">
                    Navigation
                  </span>
                </div>

                {/* Structured Menu Items with Liquid Glass SVG Icon Containers */}
                <nav className="relative z-10 flex flex-col gap-1">
                  {navLinks.map((link, i) => {
                    const isActive = link.to && location.pathname === link.to;
                    const Icon = link.icon;
                    return (
                      <motion.div
                        key={link.name}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.03 * i, type: "spring", stiffness: 460, damping: 32 }}
                      >
                        <Link
                          to={link.to}
                          onClick={() => setIsMobileMenuOpen(false)}
                          className={cn(
                            "press group flex items-center justify-between rounded-2xl px-3 py-2.5 transition-all duration-150",
                            isActive
                              ? "liquid-glass text-white"
                              : "text-white/85 hover:bg-white/[0.06] hover:text-white"
                          )}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={cn(
                                "liquid-glass h-9 w-9 rounded-xl inline-flex items-center justify-center shrink-0 transition-colors",
                                isActive ? "text-[#3DDC97]" : "text-white/80 group-hover:text-white"
                              )}
                            >
                              <Icon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <div className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-sm leading-tight">
                                {link.name}
                              </div>
                              <div className="text-[11px] text-white/45 truncate mt-0.5">
                                {link.hint}
                              </div>
                            </div>
                          </div>
                          <ArrowRight
                            className={cn(
                              "h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5",
                              isActive ? "text-[#3DDC97]" : "text-white/35"
                            )}
                          />
                        </Link>
                      </motion.div>
                    );
                  })}
                </nav>

                {/* Action Footer with Liquid Glass Sign In Pill */}
                <div className="relative z-10 mt-3 grid grid-cols-2 gap-2 border-t border-white/[0.08] pt-3 font-['Samsung_Sharp_Sans',_sans-serif]">
                  <Link to="/auth" onClick={() => setIsMobileMenuOpen(false)}>
                    <Button
                      variant="ghost"
                      className="liquid-glass press w-full h-10 rounded-full text-xs font-bold text-white border-0"
                    >
                      Sign in
                    </Button>
                  </Link>
                  <Link to="/auth" onClick={() => setIsMobileMenuOpen(false)}>
                    <Button className="press w-full h-10 rounded-full text-xs font-bold bg-[#3DDC97] text-black hover:bg-[#3DDC97]/90">
                      Join Beta
                    </Button>
                  </Link>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
