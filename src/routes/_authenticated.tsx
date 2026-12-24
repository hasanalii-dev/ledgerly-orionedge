import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { CustomContextMenu } from "@/components/custom-context-menu";
import { LumenChatbot } from "@/components/lumen-chatbot";

let lastVerifiedAt = 0;
const VERIFY_INTERVAL_MS = 5 * 60 * 1000;

async function verifyUserInBackground() {
  const now = Date.now();
  if (now - lastVerifiedAt < VERIFY_INTERVAL_MS) return;
  lastVerifiedAt = now;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data?.user) {
      await supabase.auth.signOut();
      if (typeof window !== "undefined") {
        window.location.replace("/auth");
      }
    }
  } catch {
    // Allow subsequent check to retry if transient network issue
    lastVerifiedAt = 0;
  }
}

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    try {
      const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
      const session = sessionData?.session;

      if (!sessionErr && session?.user) {
        // Non-blocking background check every 5 minutes so tab switches are 0ms instant
        void verifyUserInBackground();
        return { user: session.user };
      }

      // Cold/missing local session: fall back to blocking getUser check once
      const { data, error } = await supabase.auth.getUser();
      if (error || !data?.user) {
        if (session) {
          await supabase.auth.signOut();
        }
        throw redirect({ to: "/auth" });
      }

      lastVerifiedAt = Date.now();
      return { user: data.user };
    } catch (err: any) {
      if (err && typeof err === "object" && err.isRedirect) {
        throw err;
      }
      console.error("Auth beforeLoad error:", err);
      throw redirect({ to: "/auth" });
    }
  },
  component: () => (
    <>
      <Outlet />
      <CustomContextMenu />
      <LumenChatbot />
    </>
  ),
});
