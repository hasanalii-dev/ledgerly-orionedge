import type { ReactNode } from "react";
import { LayoutGroup, motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { sounds } from "@/lib/sounds";

/** Shared spring curve so active Liquid Glass beans visibly glide past intermediate options. */
export const LIQUID_PILL_SPRING = {
  type: "spring" as const,
  stiffness: 380,
  damping: 32,
  mass: 0.85,
};

interface LiquidGlassPillBeanProps {
  layoutId: string;
  className?: string;
}

/** Shared animated Liquid Glass active capsule rendered behind a selected pill option. */
export function LiquidGlassPillBean({ layoutId, className }: LiquidGlassPillBeanProps) {
  return (
    <motion.span
      layoutId={layoutId}
      transition={LIQUID_PILL_SPRING}
      className={cn(
        "liquid-glass absolute inset-0 rounded-full pointer-events-none z-0",
        className
      )}
    />
  );
}

export interface LiquidPillOption<T extends string> {
  id: T;
  label: ReactNode;
  icon?: ReactNode;
  badge?: ReactNode;
  activeClassName?: string;
  title?: string;
}

interface LiquidGlassSegmentedProps<T extends string> {
  layoutId: string;
  value: T;
  onChange: (value: T) => void;
  options: LiquidPillOption<T>[];
  className?: string;
  buttonClassName?: string;
  beanClassName?: string;
  scrollable?: boolean;
  fullWidthButtons?: boolean;
}

/**
 * Recessed dark Liquid Glass track with an inner Liquid Glass bean
 * that glides smoothly past every option when switching selection.
 */
export function LiquidGlassSegmented<T extends string>({
  layoutId,
  value,
  onChange,
  options,
  className,
  buttonClassName,
  beanClassName,
  scrollable = false,
  fullWidthButtons = false,
}: LiquidGlassSegmentedProps<T>) {
  return (
    <LayoutGroup id={layoutId}>
      <motion.div
        layoutScroll={scrollable}
        className={cn(
          "liquid-glass-dark relative inline-flex items-center gap-1 p-1 rounded-full",
          scrollable && "overflow-x-auto max-w-full no-scrollbar",
          className
        )}
      >
        {options.map((opt) => {
          const isActive = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              title={opt.title}
              onClick={() => {
                if (!isActive) sounds.toggle();
                onChange(opt.id);
              }}
              className={cn(
                "press relative px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center justify-center gap-1.5",
                fullWidthButtons && "flex-1",
                isActive ? cn("text-[#3DDC97] font-semibold", opt.activeClassName) : "text-white/60 hover:text-white",
                buttonClassName
              )}
            >
              {isActive && <LiquidGlassPillBean layoutId={layoutId} className={beanClassName} />}
              {opt.icon && <span className="relative z-10 inline-flex items-center shrink-0">{opt.icon}</span>}
              <span className="relative z-10 inline-flex items-center gap-1.5">{opt.label}</span>
              {opt.badge && <span className="relative z-10 inline-flex items-center">{opt.badge}</span>}
            </button>
          );
        })}
      </motion.div>
    </LayoutGroup>
  );
}
