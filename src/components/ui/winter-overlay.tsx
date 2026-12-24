import type { CSSProperties } from "react";

const CARD_FLAKES = [
  { left: "10%", size: 2.5, dur: "4.8s", delay: "0s", drift: "8px", opacity: 0.65 },
  { left: "26%", size: 2, dur: "6.0s", delay: "-1.9s", drift: "-6px", opacity: 0.48 },
  { left: "44%", size: 3, dur: "5.4s", delay: "-3.1s", drift: "10px", opacity: 0.58 },
  { left: "64%", size: 2, dur: "6.3s", delay: "-1.1s", drift: "-8px", opacity: 0.50 },
  { left: "82%", size: 2.5, dur: "5.1s", delay: "-2.7s", drift: "7px", opacity: 0.60 },
];

const LIGHT_SHARDS = [
  { left: "14%", top: "24%", x: "-22px", y: "42px", r0: "-18deg", r1: "-72deg", w: 12, h: 9 },
  { left: "34%", top: "58%", x: "-12px", y: "48px", r0: "22deg", r1: "64deg", w: 10, h: 8 },
  { left: "52%", top: "34%", x: "10px", y: "52px", r0: "-8deg", r1: "42deg", w: 14, h: 10 },
  { left: "72%", top: "62%", x: "20px", y: "46px", r0: "15deg", r1: "-48deg", w: 11, h: 8 },
  { left: "86%", top: "26%", x: "24px", y: "40px", r0: "-28deg", r1: "36deg", w: 10, h: 8 },
];

/**
 * Gentle falling snow inside the card + multi-layered fluffy snowdrift with soft blur tints at the bottom.
 */
export function WinterCardSnow({ showParticles = true }: { showParticles?: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-[1]">
      {/* Gentle Snow Particles Falling Inside Card */}
      {showParticles &&
        CARD_FLAKES.map((f, idx) => (
          <span
            key={idx}
            className="winter-card-flake absolute top-0 rounded-full bg-white/95"
            style={
              {
                left: f.left,
                width: `${f.size}px`,
                height: `${f.size}px`,
                "--flake-dur": f.dur,
                "--flake-delay": f.delay,
                "--flake-drift": f.drift,
                "--flake-opacity": f.opacity,
              } as CSSProperties
            }
          />
        ))}

      {/* Soft Blurred Ice & Snow Tint Glow at Bottom */}
      <div
        className="absolute -bottom-2 -inset-x-4 h-12 pointer-events-none"
        style={{
          background:
            "radial-gradient(85% 90% at 50% 100%, rgba(224,242,254,0.42) 0%, rgba(186,230,253,0.20) 48%, transparent 100%)",
          filter: "blur(6px)",
        }}
      />

      {/* Multi-Layered Accumulated Snowbank with Soft Edge Blur */}
      <svg
        viewBox="0 0 400 44"
        preserveAspectRatio="none"
        className="absolute bottom-0 inset-x-0 w-full h-9"
      >
        <defs>
          <filter id="snowSoftBlur" x="-10%" y="-25%" width="120%" height="150%">
            <feGaussianBlur stdDeviation="2.4" />
          </filter>
          <linearGradient id="snowBack" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#E0F2FE" stopOpacity="0.52" />
          </linearGradient>
          <linearGradient id="snowMid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.55" />
            <stop offset="65%" stopColor="#E0F2FE" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#F8FAFC" stopOpacity="0.88" />
          </linearGradient>
          <linearGradient id="snowFront" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
            <stop offset="55%" stopColor="#E0F2FE" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.90" />
          </linearGradient>
        </defs>

        {/* Blurred Back Powder Mist */}
        <path
          d="M-10,44 L-10,20 C28,10 64,25 104,15 C146,6 190,24 236,14 C278,6 318,22 360,12 C380,8 394,14 410,16 L410,44 Z"
          fill="url(#snowBack)"
          filter="url(#snowSoftBlur)"
        />

        {/* Softly Blurred Mid Snowdrift */}
        <path
          d="M-10,44 L-10,26 C34,18 68,30 108,21 C148,13 190,28 230,20 C272,12 310,28 352,19 C374,14 390,20 410,22 L410,44 Z"
          fill="url(#snowMid)"
          filter="url(#snowSoftBlur)"
        />

        {/* Front Crisp-Soft Snow Crest */}
        <path
          d="M0,44 L0,31 C26,26 54,34 90,28 C126,22 158,35 200,28 C238,22 280,34 322,27 C354,22 378,28 400,30 L400,44 Z"
          fill="url(#snowFront)"
        />
      </svg>
    </div>
  );
}
