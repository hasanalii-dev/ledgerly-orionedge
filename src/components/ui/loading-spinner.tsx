import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export function ShimmerLogo({
  src = "/logowg.png",
  alt = "Capient",
  className = "h-10 w-10",
}: {
  src?: string;
  alt?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative shrink-0", className)}>
      <img src={src} alt={alt} className="h-full w-full object-contain" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          WebkitMaskImage: `url('${src}')`,
          maskImage: `url('${src}')`,
          WebkitMaskSize: "contain",
          maskSize: "contain",
          WebkitMaskPosition: "center",
          maskPosition: "center",
          WebkitMaskRepeat: "no-repeat",
          maskRepeat: "no-repeat",
        }}
      >
        <div
          className="absolute -inset-[70%] bg-[linear-gradient(135deg,transparent_30%,rgba(167,243,208,0.65)_44%,rgba(255,255,255,1)_50%,rgba(167,243,208,0.65)_56%,transparent_70%)] mix-blend-screen"
          style={{ animation: "diagonalShimmer 0.95s linear infinite" }}
        />
      </div>
    </div>
  );
}

export function LoadingSpinner() {
  return (
    <div className="flex h-full min-h-[60vh] w-full flex-1 items-center justify-center">
      <div className="flex flex-col items-center gap-8 animate-in fade-in duration-500">
        <div className="relative">
          <div className="absolute inset-0 bg-emerald-500/20 blur-[30px] rounded-full animate-pulse" />
          <motion.div 
            initial={{ scale: 0.95, opacity: 0.8 }}
            animate={{ scale: [0.95, 1.05, 0.95], opacity: [0.8, 1, 0.8] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
            className="liquid-glass relative h-20 w-20 rounded-[22px] flex items-center justify-center shadow-[0_0_40px_rgba(16,185,129,0.18)]"
          >
            <ShimmerLogo src="/logowg.png" alt="Loading" className="h-10 w-10" />
          </motion.div>
        </div>
      </div>
    </div>
  );
}

export function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-both">
      {children}
    </div>
  );
}
