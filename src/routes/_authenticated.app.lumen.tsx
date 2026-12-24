import { createFileRoute, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { LumenChatSurface, LumenOrbIcon } from "@/components/lumen-chatbot";
import { sounds } from "@/lib/sounds";

export const Route = createFileRoute("/_authenticated/app/lumen")({
  component: LumenPage,
});

function LumenPage() {
  const router = useRouter();

  return (
    <div className="min-h-dvh bg-[#060908] text-white flex flex-col p-3 sm:p-6">
      <div className="max-w-4xl w-full mx-auto flex-1 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              sounds.click();
              router.history.back();
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full liquid-glass bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.12] text-xs font-medium text-white/85 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>

          <div className="flex items-center gap-2 text-xs text-white/55">
            <LumenOrbIcon className="w-5 h-5" />
            <span>Lumen Full Workspace Chat</span>
          </div>
        </div>

        <div
          style={{
            boxShadow:
              "inset 1.5px 1.5px 1px -0.5px rgba(255,255,255,0.42), inset -1px -1px 1px -0.5px rgba(255,255,255,0.14), inset 0 1px 0 rgba(255,255,255,0.22), 0 24px 70px rgba(0,0,0,0.55)",
          }}
          className="flex-1 min-h-[calc(100dvh-110px)] rounded-[28px] liquid-glass-dropdown bg-black/32 backdrop-blur-2xl overflow-hidden"
        >
          <LumenChatSurface mode="page" />
        </div>
      </div>
    </div>
  );
}
