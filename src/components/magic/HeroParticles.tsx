import { useEffect, useState } from "react";
import { motion } from "framer-motion";

export function HeroParticles() {
  const [particles, setParticles] = useState<
    { id: number; startX: number; endX: number; y: number; size: number; delay: number; duration: number }[]
  >([]);

  useEffect(() => {
    // Generate 40 random particles across the hero text area
    const generated = Array.from({ length: 40 }).map((_, i) => {
      // Start anywhere on the screen horizontally
      const startX = Math.random() * 100; 
      // Drift slowly either to the left or right by a small amount (e.g., 5-15vw)
      const drift = (Math.random() * 10 + 5) * (Math.random() > 0.5 ? 1 : -1);
      const endX = startX + drift;
      // Populate vertically around the mock dashboard area (roughly 75% to 100% of the hero)
      const y = Math.random() * 25 + 75;
      
      return {
        id: i,
        startX,
        endX,
        y,
        size: Math.random() * 1 + 0.5, // 0.5px to 1.5px (smaller)
        delay: Math.random() * 5, // random start delay
        duration: Math.random() * 20 + 20, // 20s to 40s (slow drift)
      };
    });
    setParticles(generated);
  }, []);

  if (particles.length === 0) return null;

  return (
    <div className="absolute inset-0 z-[6] pointer-events-none overflow-hidden h-[600px] mask-image:linear-gradient(to_bottom,white,transparent)">
      {particles.map((p) => (
        <motion.div
          key={p.id}
          className="absolute rounded-full bg-white"
          style={{
            top: `${p.y}%`,
            width: p.size,
            height: p.size,
          }}
          initial={{ opacity: 0, x: `${p.startX}vw` }}
          animate={{ 
            opacity: [0, 1, 0],
            x: `${p.endX}vw`,
          }}
          transition={{
            duration: p.duration,
            delay: p.delay,
            repeat: Infinity,
            ease: "linear"
          }}
        />
      ))}
    </div>
  );
}
