import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Mail, Loader2, Send } from "lucide-react";

export function InviteDialog({ plannerId, trigger, open, onOpenChange }: { plannerId: string, trigger?: React.ReactNode, open?: boolean, onOpenChange?: (open: boolean) => void }) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("editor");
  const [loading, setLoading] = useState(false);

  const isOpen = open !== undefined ? open : internalOpen;
  const setIsOpen = onOpenChange !== undefined ? onOpenChange : setInternalOpen;

  async function handleInvite() {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Check if already invited
    const { data: existing } = await supabase.from("planner_invites")
      .select("*")
      .eq("planner_id", plannerId)
      .ilike("invitee_email", cleanEmail)
      .eq("status", "pending")
      .maybeSingle();

    if (existing) {
      toast.error("An invite to this email is already pending.");
      setLoading(false);
      return;
    }

    const { error } = await supabase.from("planner_invites").insert({
      planner_id: plannerId,
      inviter_id: user.id,
      invitee_email: cleanEmail,
      role,
    });

    setLoading(false);
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Invite sent successfully!");
      setIsOpen(false);
      setEmail("");
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="w-[calc(100%-2.5rem)] max-w-[340px] sm:max-w-md !rounded-[28px] sm:!rounded-[32px] p-5 sm:p-7 text-white overflow-hidden">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2 font-display text-white text-base sm:text-lg pr-6">
              Invite Collaborator 
              <span className="liquid-glass text-[10px] uppercase tracking-wider text-emerald-300 px-2.5 py-0.5 rounded-full font-medium">Beta</span>
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-3.5 sm:gap-4 pt-2 pb-1 sm:py-4">
            <div className="space-y-2">
              <label className="text-sm text-white/75">Email address</label>
              <Input 
                type="email" 
                placeholder="colleague@example.com" 
                value={email} 
                onChange={(e) => setEmail(e.target.value)} 
                className="h-10 bg-white/[0.06] border border-white/15 text-white placeholder:text-white/40 focus-visible:ring-emerald-500/35 rounded-full px-4 text-sm transition-all"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm text-white/65">Role</label>
              <Select value={role} onValueChange={setRole}>
                <SelectTrigger className="liquid-glass press h-10 text-white rounded-full px-4 text-sm focus-visible:ring-emerald-500/30 transition-all">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="text-white rounded-2xl">
                  <SelectItem value="editor">Editor (Can make changes)</SelectItem>
                  <SelectItem value="viewer" disabled className="opacity-50 cursor-not-allowed">Viewer (Read only) — Coming Soon</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button 
              onClick={handleInvite} 
              disabled={loading || !email} 
              className="press w-full h-10 bg-gradient-to-b from-emerald-400 to-emerald-500 hover:from-emerald-300 hover:to-emerald-400 text-[#030808] font-semibold text-sm rounded-full shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_8px_24px_rgba(52,211,153,0.3)] border border-emerald-300/50 mt-2 group transition-all"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2 group-hover:translate-x-0.5 transition-transform" />}
              Send Invite
            </Button>
          </div>
      </DialogContent>
    </Dialog>
  );
}
