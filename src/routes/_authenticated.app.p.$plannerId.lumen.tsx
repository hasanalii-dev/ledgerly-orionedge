import { createFileRoute } from "@tanstack/react-router";
import { LumenChatSurface } from "@/components/lumen-chatbot";

export const Route = createFileRoute("/_authenticated/app/p/$plannerId/lumen")({
  component: PlannerLumenPage,
});

function PlannerLumenPage() {
  return (
    <div className="w-full h-full flex-1 min-h-0 overflow-hidden overscroll-none flex flex-col">
      <LumenChatSurface mode="page" />
    </div>
  );
}
