import { useEffect, useState } from "react";

/**
 * Generates an 8-bit PNG optical SDF displacement map on an offscreen canvas.
 * Displacement points strictly inward along the rounded-capsule/squircle normal
 * and tapers to zero at both the outer boundary (d=0) and flat center plateau,
 * preventing dark out-of-bounds corner artifacts while creating subtle, crisp
 * iOS-style convex lens refraction along glass rims.
 */
function createSdfLensPng(options: {
  size?: number;
  width?: number;
  height?: number;
  rimWidth: number;
  rx: number;
  maxStrength?: number;
  meniscus?: boolean;
  smooth?: boolean;
}): string {
  const {
    size = 200,
    width = size,
    height = size,
    rimWidth,
    rx,
    maxStrength = 0.75,
    meniscus = false,
    smooth = false,
  } = options;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const img = ctx.createImageData(width, height);
  const data = img.data;
  const halfW = width / 2;
  const halfH = height / 2;
  const r = Math.min(rx, halfW - 1, halfH - 1);
  const bx = halfW - r;
  const by = halfH - r;

  for (let y = 0; y < height; y++) {
    const py = y + 0.5 - halfH;
    const ay = Math.abs(py);
    const qy = ay - by;

    for (let x = 0; x < width; x++) {
      const px = x + 0.5 - halfW;
      const ax = Math.abs(px);
      const qx = ax - bx;

      let distInside: number;
      let gx = 0;
      let gy = 0;

      if (qx > 0 && qy > 0) {
        const cornerDist = Math.hypot(qx, qy);
        distInside = r - cornerDist;
        if (cornerDist > 0.0001) {
          gx = -Math.sign(px) * (qx / cornerDist);
          gy = -Math.sign(py) * (qy / cornerDist);
        }
      } else {
        const edgeDistX = halfW - ax;
        const edgeDistY = halfH - ay;
        if (edgeDistX < edgeDistY) {
          distInside = edgeDistX;
          gx = -Math.sign(px);
          gy = 0;
        } else {
          distInside = edgeDistY;
          gx = 0;
          gy = -Math.sign(py);
        }
      }

      let rVal = 128;
      let gVal = 128;

      if (distInside > 0 && distInside < rimWidth) {
        const t = distInside / rimWidth;
        const slope = smooth
          ? 0.5 * (1 - Math.cos(2 * Math.PI * t)) * maxStrength
          : meniscus
            ? Math.min(1, distInside / 1.5) * Math.pow(1 - t, 1.35) * maxStrength
            : Math.sin(Math.PI * t) * maxStrength;
        rVal = Math.max(0, Math.min(255, Math.round(128 + gx * slope * 127)));
        gVal = Math.max(0, Math.min(255, Math.round(128 + gy * slope * 127)));
      }

      const idx = (y * width + x) * 4;
      data[idx] = rVal;
      data[idx + 1] = gVal;
      data[idx + 2] = 0;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL("image/png");
}

export function LiquidLens() {
  const [maps, setMaps] = useState<{
    compact: string;
    bar: string;
    dropdown: string;
    toast: string;
  } | null>(null);

  useEffect(() => {
    const ua = (
      navigator as Navigator & {
        userAgentData?: {
          brands: { brand: string }[];
        };
      }
    ).userAgentData;

    const isChromium =
      (ua?.brands?.some((browser) =>
        /Chromium|Google Chrome|Microsoft Edge/.test(browser.brand),
      ) ?? false) ||
      (/Chrome|Chromium|Edg/.test(navigator.userAgent) &&
        !/Firefox/.test(navigator.userAgent));

    if (!isChromium) return;

    const compact = createSdfLensPng({
      size: 200,
      rimWidth: 16,
      rx: 28,
      maxStrength: 0.75,
    });

    const bar = createSdfLensPng({
      size: 220,
      rimWidth: 26,
      rx: 86,
      maxStrength: 0.94,
      meniscus: true,
    });

    const dropdown = createSdfLensPng({
      size: 256,
      rimWidth: 32,
      rx: 34,
      maxStrength: 0.92,
      meniscus: true,
    });

    const toast = createSdfLensPng({
      width: 360,
      height: 58,
      rimWidth: 24,
      rx: 24,
      maxStrength: 0.45,
      smooth: true,
    });

    if (compact && bar && dropdown && toast) {
      setMaps({ compact, bar, dropdown, toast });
      document.documentElement.classList.add("lens");
    }

    return () => {
      document.documentElement.classList.remove("lens");
    };
  }, []);

  if (!maps) return null;

  return (
    <svg
      aria-hidden
      width="0"
      height="0"
      style={{ position: "fixed", top: 0, left: 0, pointerEvents: "none", zIndex: -1 }}
    >
      <filter
        id="liquid-lens"
        x="0"
        y="0"
        width="100%"
        height="100%"
        colorInterpolationFilters="sRGB"
      >
        <feImage href={maps.compact} preserveAspectRatio="none" result="map" />
        <feDisplacementMap
          in="SourceGraphic"
          in2="map"
          scale="16"
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>

      <filter
        id="liquid-lens-bar"
        x="0"
        y="0"
        width="100%"
        height="100%"
        colorInterpolationFilters="sRGB"
      >
        <feGaussianBlur in="SourceGraphic" stdDeviation="0.65" edgeMode="duplicate" result="soft" />
        <feImage href={maps.bar} preserveAspectRatio="none" result="map" />
        <feDisplacementMap
          in="soft"
          in2="map"
          scale="26"
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>

      <filter
        id="liquid-lens-dropdown"
        x="0"
        y="0"
        width="100%"
        height="100%"
        colorInterpolationFilters="sRGB"
      >
        <feGaussianBlur in="SourceGraphic" stdDeviation="2.4" edgeMode="duplicate" result="soft" />
        <feImage href={maps.dropdown} preserveAspectRatio="none" result="map" />
        <feDisplacementMap
          in="soft"
          in2="map"
          scale="34"
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>

      <filter
        id="liquid-lens-toast"
        x="0"
        y="0"
        width="100%"
        height="100%"
        colorInterpolationFilters="sRGB"
      >
        <feGaussianBlur in="SourceGraphic" stdDeviation="1.4" edgeMode="duplicate" result="soft" />
        <feImage href={maps.toast} preserveAspectRatio="none" result="map" />
        <feDisplacementMap
          in="soft"
          in2="map"
          scale="11"
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>
    </svg>
  );
}
