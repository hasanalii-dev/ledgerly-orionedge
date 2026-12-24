import { createFileRoute, Link } from "@tanstack/react-router";
import { MarketingNavbar } from "@/components/MarketingNavbar";
import { ShieldCheck, Lock, Server, Key, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MarketingFooter } from "@/components/MarketingFooter";

export const Route = createFileRoute("/security")({
  component: SecurityPage,
});

function AuroraWaveCard({
  icon: Icon,
  title,
  description,
  className = "",
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  className?: string;
}) {
  return (
    <div className={`relative group transition-transform duration-500 hover:-translate-y-2 ${className}`}>
      {/* Ambient emerald halo glow behind and underneath the card */}
      <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 w-[85%] h-36 bg-[#3DDC97]/25 blur-[60px] rounded-full pointer-events-none opacity-80 group-hover:opacity-100 group-hover:bg-[#3DDC97]/35 transition-all duration-500" />

      {/* Outer Card Shell with enhanced curvature */}
      <div className="relative w-full h-full rounded-[38px] md:rounded-[40px] p-[1px] overflow-hidden shadow-2xl bg-gradient-to-b from-white/15 via-white/5 to-transparent">
        {/* Inner Card Surface */}
        <div className="relative w-full h-full bg-[#080b09] rounded-[37px] md:rounded-[39px] p-8 lg:p-10 flex flex-col justify-between overflow-hidden shadow-[inset_0_1px_2px_rgba(255,255,255,0.08)] min-h-[380px]">
          
          {/* Solid Emerald Aurora Wave Layer with High Gaussian Blur and Fluid Wave Animation */}
          <div className="absolute bottom-0 inset-x-0 h-[68%] pointer-events-none overflow-hidden rounded-b-[37px] md:rounded-b-[39px] z-0">
            <style>{`
              @keyframes aurora-wave-1 {
                0%, 100% { transform: translate3d(0, 0, 0) scale(1, 1); }
                50% { transform: translate3d(-25px, 12px, 0) scale(1.05, 0.95); }
              }
              @keyframes aurora-wave-2 {
                0%, 100% { transform: translate3d(0, 0, 0) scale(1, 1); }
                50% { transform: translate3d(30px, -15px, 0) scale(0.95, 1.06); }
              }
              @keyframes aurora-wave-3 {
                0%, 100% { transform: translate3d(0, 0, 0) scale(1, 1); }
                50% { transform: translate3d(-18px, -12px, 0) scale(1.04, 0.96); }
              }
              @keyframes aurora-wave-4 {
                0%, 100% { transform: translate3d(0, 0, 0) scale(1, 1); }
                50% { transform: translate3d(20px, 8px, 0) scale(0.96, 1.04); }
              }
              .aurora-anim-1 { animation: aurora-wave-1 9s ease-in-out infinite; transform-origin: center bottom; }
              .aurora-anim-2 { animation: aurora-wave-2 12s ease-in-out infinite 0.5s; transform-origin: center bottom; }
              .aurora-anim-3 { animation: aurora-wave-3 10s ease-in-out infinite 1s; transform-origin: center bottom; }
              .aurora-anim-4 { animation: aurora-wave-4 8s ease-in-out infinite 1.5s; transform-origin: center bottom; }
            `}</style>
            
            <div className="absolute -bottom-6 inset-x-[-15%] h-[95%] opacity-95 filter blur-[42px] transition-all duration-700 group-hover:scale-105 group-hover:opacity-100">
              <svg
                viewBox="0 0 500 300"
                className="w-full h-full"
                preserveAspectRatio="none"
              >
                {/* 1. Deep Forest Emerald Wave */}
                <g className="aurora-anim-1">
                  <path
                    d="M 0,90 Q 130,30 260,105 T 500,65 L 500,300 L 0,300 Z"
                    fill="#047857"
                  />
                </g>
                
                {/* 2. Vivid Capient Emerald Wave */}
                <g className="aurora-anim-2">
                  <path
                    d="M 0,145 Q 140,70 290,145 T 500,115 L 500,300 L 0,300 Z"
                    fill="#3DDC97"
                  />
                </g>

                {/* 3. Luminous Mint-Emerald Highlight Wave */}
                <g className="aurora-anim-3">
                  <path
                    d="M 0,185 Q 130,110 270,180 T 500,160 L 500,300 L 0,300 Z"
                    fill="#6ee7b7"
                  />
                </g>

                {/* 4. Glowing White Core Wave */}
                <g className="aurora-anim-4">
                  <path
                    d="M 0,220 Q 120,150 250,220 T 430,225 L 430,300 L 0,300 Z"
                    fill="#ffffff"
                  />
                </g>
              </svg>
            </div>

            {/* Smooth top-down dark fade mask to blend with card top */}
            <div className="absolute inset-0 bg-gradient-to-b from-[#080b09] via-[#080b09]/50 to-transparent z-0" />
          </div>

          {/* Giant Bottom-Right Watermark Icon */}
          <Icon className="absolute -bottom-8 -right-8 w-48 h-48 text-white/[0.04] z-0 pointer-events-none group-hover:scale-110 group-hover:rotate-6 transition-transform duration-700" />

          {/* Card Content Top */}
          <div className="relative z-10">
            <div className="liquid-glass w-12 h-12 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-all duration-500">
              <Icon className="w-5 h-5 text-white" />
            </div>

            <h3 className="text-xl sm:text-2xl font-display font-bold text-white mb-3 tracking-tight">
              {title}
            </h3>

            <p className="text-white/60 text-xs sm:text-[13px] leading-relaxed font-light max-w-md">
              {description}
            </p>
          </div>

          {/* Card Content Bottom Link */}
          <div className="relative z-10 pt-6 mt-auto">
            <span className="text-xs sm:text-sm font-medium text-white underline underline-offset-4 decoration-white/30 group-hover:decoration-white transition-colors cursor-pointer inline-flex items-center gap-1.5">
              Learn more <ArrowRight className="w-3.5 h-3.5 opacity-60 group-hover:translate-x-1 group-hover:opacity-100 transition-all" />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function SecurityPage() {
  return (
    <div className="min-h-screen bg-[#0b0e0c] text-foreground font-sans relative overflow-x-hidden selection:bg-[#3DDC97]/30">
      <MarketingNavbar />
      
      {/* Background glow */}
      <div className="absolute inset-0 pointer-events-none z-0 flex items-start justify-center overflow-hidden">
        <div className="w-[80vw] h-[50vh] bg-[#3DDC97]/10 blur-[120px] rounded-full mt-[-10vh]" />
        <div className="absolute top-[20%] left-[10%] w-[30vw] h-[30vh] bg-emerald-500/5 blur-[100px] rounded-full mix-blend-screen" />
        <div className="absolute top-[30%] right-[10%] w-[30vw] h-[40vh] bg-[#3DDC97]/5 blur-[120px] rounded-full mix-blend-screen" />
      </div>

      <main className="max-w-6xl mx-auto px-6 pt-40 pb-32 relative z-10">
        <div className="text-center mb-20 relative">
          <div className="liquid-glass press inline-flex items-center justify-center p-3.5 rounded-full mb-6 relative group">
            <div className="absolute inset-0 rounded-full bg-[#3DDC97]/20 blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            <ShieldCheck className="w-8 h-8 text-[#3DDC97] relative z-10" />
          </div>
          <h1 className="text-4xl md:text-6xl font-display font-bold text-white mb-4 tracking-tighter drop-shadow-2xl">
            Enterprise-Grade <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#3DDC97] to-emerald-400">Security</span>
          </h1>
          <p className="text-sm md:text-base text-white/60 max-w-2xl mx-auto font-light leading-relaxed">
            Your financial data is your most sensitive asset. Capient is built from the ground up with military-grade encryption and strict privacy protocols to ensure your data remains yours, and only yours.
          </p>
        </div>
        
        <div className="grid md:grid-cols-2 gap-6 lg:gap-8 mb-20">
          {/* Bank-Level Encryption */}
          <AuroraWaveCard
            icon={Lock}
            title="Bank-Level Encryption"
            description="All data transmitted to and from Capient is encrypted in transit using industry-standard TLS 1.3. Once it reaches our servers, it is encrypted at rest using AES-256 encryption. We utilize advanced Row Level Security (RLS) to ensure that your data is mathematically isolated from other users at the database level."
          />
          
          {/* Authentication & Identity */}
          <AuroraWaveCard
            icon={Key}
            title="Authentication & Identity"
            description="We employ secure, token-based authentication for all accounts. Your passwords are cryptographically hashed using bcrypt before being stored, meaning even we cannot see your password. We also support advanced session management to ensure you can securely revoke access to any device."
          />
          
          {/* Secure Infrastructure */}
          <AuroraWaveCard
            icon={Server}
            title="Secure Infrastructure"
            description="Our servers are hosted in highly secure, SOC 2 Type II compliant data centers. We employ automated threat detection, continuous security monitoring, and regular vulnerability scanning to proactively protect against emerging threats."
          />
          
          {/* Data Privacy Guarantee */}
          <AuroraWaveCard
            icon={ShieldCheck}
            title="Data Privacy Guarantee"
            description="We do not, and will never, sell your data to third parties, advertisers, or aggregators. We only use your data to provide the Capient service to you. You maintain full ownership of your data and can export or delete your entire account at any time."
          />
        </div>

        {/* Security CTA Card with Aurora Wave Gradient */}
        <div className="relative w-full rounded-[38px] md:rounded-[40px] p-[1px] overflow-hidden shadow-2xl group transition-all duration-700 bg-gradient-to-b from-white/15 via-white/5 to-transparent">
          {/* Ambient Emerald Halo Glow */}
          <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 w-[90%] h-36 bg-[#3DDC97]/25 blur-[60px] rounded-full pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity duration-500" />

          {/* Inner Card Container */}
          <div className="relative w-full bg-[#080b09] rounded-[37px] md:rounded-[39px] p-8 sm:p-12 md:p-14 flex flex-col md:flex-row items-center justify-between gap-8 md:gap-12 overflow-hidden shadow-[inset_0_1px_2px_rgba(255,255,255,0.08)]">
            
            {/* Aurora Wave Gradient Layer on the Right/Bottom */}
            <div className="absolute bottom-0 right-0 w-full md:w-[60%] h-[75%] md:h-full pointer-events-none overflow-hidden rounded-b-[37px] md:rounded-r-[39px] md:rounded-bl-none z-0">
              <div className="absolute -bottom-10 md:-bottom-20 -right-10 w-[120%] h-[120%] opacity-90 filter blur-[45px] transition-all duration-700 group-hover:scale-105 group-hover:opacity-100">
                <svg viewBox="0 0 500 300" className="w-full h-full" preserveAspectRatio="none">
                  <g className="aurora-anim-1">
                    <path d="M 0,90 Q 130,30 260,105 T 500,65 L 500,300 L 0,300 Z" fill="#047857" />
                  </g>
                  <g className="aurora-anim-2">
                    <path d="M 0,145 Q 140,70 290,145 T 500,115 L 500,300 L 0,300 Z" fill="#3DDC97" />
                  </g>
                  <g className="aurora-anim-3">
                    <path d="M 0,185 Q 130,110 270,180 T 500,160 L 500,300 L 0,300 Z" fill="#6ee7b7" />
                  </g>
                  <g className="aurora-anim-4">
                    <path d="M 0,220 Q 120,150 250,220 T 430,225 L 430,300 L 0,300 Z" fill="#ffffff" />
                  </g>
                </svg>
              </div>
              <div className="absolute inset-0 bg-gradient-to-r from-[#080b09] via-[#080b09]/70 to-transparent z-0" />
              <div className="absolute inset-0 bg-gradient-to-b from-[#080b09] via-transparent to-transparent z-0" />
            </div>

            {/* Left Content */}
            <div className="relative z-10 text-center md:text-left flex-1 max-w-xl">
              <div className="liquid-glass press inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-medium text-white/85 mb-4">
                <ShieldCheck className="w-3.5 h-3.5 text-[#3DDC97]" /> Security Operations
              </div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-display font-bold text-white tracking-tight">
                Have specific security questions?
              </h2>
              <p className="text-white/60 text-xs sm:text-sm font-light leading-relaxed mt-2.5">
                Our security engineering team provides direct technical documentation, compliance reports, and architectural overviews.
              </p>
            </div>

            {/* Right Action */}
            <div className="relative z-10 w-full md:w-auto shrink-0 flex items-center justify-center">
              <Link to="/contact" className="w-full md:w-auto">
                <Button className="press w-full md:w-auto h-12 px-7 rounded-full bg-white text-black font-semibold text-sm hover:bg-[#3DDC97] hover:text-black transition-all duration-300 shadow-xl hover:scale-105 inline-flex items-center justify-center gap-2 group/btn cursor-pointer">
                  Contact Security Team
                  <ArrowRight className="w-4 h-4 transition-transform group-hover/btn:translate-x-1" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
