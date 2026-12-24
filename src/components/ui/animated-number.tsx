import { useEffect, useRef, useState } from "react";

interface AnimatedNumberProps {
  value: string | number;
  durationMs?: number;
  className?: string;
}

const VALUE_REGEX = /^(.*?)([0-9][0-9,]*(?:\.[0-9]+)?)(.*)$/;

/**
 * Smoothly animates formatted numbers (e.g. "PKR 590K", "+PKR 1,500", "-72.55%", "12")
 * from 0 on initial mount and smoothly interpolates between subsequent updates.
 */
export function AnimatedNumber({ value, durationMs = 680, className }: AnimatedNumberProps) {
  const raw = typeof value === "number" ? String(value) : value;
  const match = raw ? raw.match(VALUE_REGEX) : null;

  const targetNum = match ? parseFloat(match[2].replace(/,/g, "")) : NaN;
  const prefix = match ? match[1] : "";
  const numPart = match ? match[2] : "";
  const suffix = match ? match[3] : "";
  const decimals = numPart.includes(".") ? numPart.split(".")[1].length : 0;
  const useGrouping = numPart.includes(",");

  const [displayNum, setDisplayNum] = useState<number>(() => (Number.isFinite(targetNum) ? 0 : 0));
  const prevTargetRef = useRef<number>(0);

  useEffect(() => {
    if (!Number.isFinite(targetNum)) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || durationMs <= 0) {
      prevTargetRef.current = targetNum;
      setDisplayNum(targetNum);
      return;
    }

    const from = prevTargetRef.current;
    const to = targetNum;
    if (from === to) {
      setDisplayNum(to);
      return;
    }

    let frameId = 0;
    const start = performance.now();

    const step = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = from + (to - from) * eased;
      setDisplayNum(current);

      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        prevTargetRef.current = to;
        setDisplayNum(to);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [targetNum, durationMs]);

  if (!match || !Number.isFinite(targetNum)) {
    return <span className={className}>{raw}</span>;
  }

  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping,
  }).format(displayNum);

  return (
    <span className={className}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
