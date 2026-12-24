import { useEffect, useState } from "react";
import { Toaster as Sonner, toast } from "sonner";
import { Check, AlertCircle, Info, AlertTriangle, Loader2 } from "lucide-react";
import { sounds } from "@/lib/sounds";

const SOUND_PATCHED = Symbol.for("capient_toast_sound_patched");
if (typeof window !== "undefined" && !(toast as any)[SOUND_PATCHED]) {
  (toast as any)[SOUND_PATCHED] = true;
  const origSuccess = toast.success.bind(toast);
  const origError = toast.error.bind(toast);
  const origInfo = toast.info.bind(toast);
  const origWarning = toast.warning.bind(toast);

  toast.success = ((...args: Parameters<typeof toast.success>) => {
    sounds.success();
    return origSuccess(...args);
  }) as typeof toast.success;

  toast.error = ((...args: Parameters<typeof toast.error>) => {
    sounds.error();
    return origError(...args);
  }) as typeof toast.error;

  toast.info = ((...args: Parameters<typeof toast.info>) => {
    sounds.notification();
    return origInfo(...args);
  }) as typeof toast.info;

  toast.warning = ((...args: Parameters<typeof toast.warning>) => {
    sounds.warning();
    return origWarning(...args);
  }) as typeof toast.warning;
}

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ position, ...props }: ToasterProps) => {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(max-width: 767px)").matches : false,
  );

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return (
    <Sonner
      className="toaster group"
      position={isMobile ? "top-center" : (position ?? "bottom-right")}
      mobileOffset={{ top: 14, left: 16, right: 16 }}
      icons={{
        success: <Check className="h-3.5 w-3.5 text-[#3DDC97] stroke-[2.6]" />,
        error: <AlertCircle className="h-3.5 w-3.5 text-[#FF3366]" />,
        info: <Info className="h-3.5 w-3.5 text-sky-400" />,
        warning: <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />,
        loading: <Loader2 className="h-3.5 w-3.5 text-white/85 animate-spin" />,
      }}
      toastOptions={{
        style: {
          ["--normal-bg" as any]: "transparent",
          ["--normal-border" as any]: "transparent",
          ["--success-bg" as any]: "transparent",
          ["--error-bg" as any]: "transparent",
          ["--info-bg" as any]: "transparent",
          ["--warning-bg" as any]: "transparent",
          ["--toast-svg-margin-start" as any]: "0px",
          ["--toast-svg-margin-end" as any]: "0px",
          ["--toast-icon-margin-start" as any]: "0px",
          ["--toast-icon-margin-end" as any]: "0px",
          background:
            "linear-gradient(180deg, rgba(255, 255, 255, 0.13) 0%, rgba(255, 255, 255, 0.04) 48%, rgba(6, 10, 8, 0.34) 100%)",
          border: "0",
          boxShadow:
            "inset 0 1px 0 0 rgba(255, 255, 255, 0.66), inset 1px 0 0 0 rgba(255, 255, 255, 0.32), inset 0 -1px 0 0 rgba(255, 255, 255, 0.2), inset -1px 0 0 0 rgba(255, 255, 255, 0.14), inset 0 2px 12px -2px rgba(255, 255, 255, 0.1), 0 0 0 0.5px rgba(255, 255, 255, 0.2), 0 18px 44px -12px rgba(0, 0, 0, 0.78)",
          borderRadius: "24px",
          color: "#ffffff",
          padding: "11px 16px 11px 12px",
          fontFamily: "'Questrial', sans-serif",
        },
        classNames: {
          toast:
            "liquid-glass-toast group toast !rounded-[24px] !border-0 !text-white !font-['Questrial',_sans-serif]",
          icon: "liquid-glass !w-7 !h-7 !rounded-full !m-0 !mr-2.5 !flex !items-center !justify-center !shrink-0",
          title: "!text-white !font-['Samsung_Sharp_Sans',_sans-serif] !font-bold !text-[13px] !tracking-wide",
          description: "!text-white/75 !text-xs !mt-0.5",
          actionButton: "!bg-[#3DDC97] !text-[#030808] !font-['Samsung_Sharp_Sans',_sans-serif] !font-bold !rounded-full !text-xs !px-3.5 !py-1.5 !shadow-sm !hover:bg-[#3DDC97]/90 !cursor-pointer",
          cancelButton: "!bg-white/10 !text-white !border !border-white/15 !rounded-full !text-xs !px-3.5 !py-1.5 !hover:bg-white/15 !cursor-pointer",
          success: "!text-white",
          error: "!text-white",
          info: "!text-white",
          warning: "!text-white",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
