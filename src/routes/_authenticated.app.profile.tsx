import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { setMobileDockSaveActions } from "@/lib/mobile-dock-override";
import { 
  User, Dice5, Pencil, Bug, Mail, ArrowRight, Calendar, Briefcase, 
  Lock, Key, Shield, ShieldCheck, Smartphone, Laptop, Clock, 
  CheckCircle2, Trash2, LogOut, Settings, Fingerprint, History, 
  CreditCard, Upload, Copy, Check, Loader2, Activity, ArrowDownLeft, ArrowUpRight
} from "lucide-react";
import { formatMoney } from "@/lib/format";
import { format } from "date-fns";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, 
  AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction 
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/app/profile")({
  component: ProfilePage,
});

const PRESET_AVATARS = [
  "https://api.dicebear.com/7.x/notionists/svg?seed=Felix",
  "https://api.dicebear.com/7.x/notionists/svg?seed=Aria",
  "https://api.dicebear.com/7.x/notionists/svg?seed=Zack",
  "https://api.dicebear.com/7.x/notionists/svg?seed=Luna",
  "https://api.dicebear.com/7.x/notionists/svg?seed=Leo",
  "https://api.dicebear.com/7.x/notionists/svg?seed=Maya",
];

function ProfilePage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { data: profile, refetch } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      return { ...data, email: user.email, id: user.id };
    },
  });

  const { data: pendingInvites = [], refetch: refetchInvites } = useQuery({
    queryKey: ["pending_invites_profile"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !user.email) return [];
      
      return (await (supabase as any).from("planner_invites").select("*, planners(name)").eq("invitee_email", user.email).eq("status", "pending")).data ?? [];
    },
  });

  const { data: userPlannerIds = [] } = useQuery({
    queryKey: ["user_planner_ids_profile"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];
      const { data: owned } = await supabase.from("planners").select("id").eq("user_id", user.id);
      const { data: collab } = await (supabase as any).from("planner_collaborators").select("planner_id").eq("user_id", user.id);
      const ids = new Set<string>();
      (owned || []).forEach(p => ids.add(p.id));
      (collab || []).forEach((c: any) => ids.add(c.planner_id));
      return Array.from(ids);
    },
  });

  const plannersCount = userPlannerIds.length;

  const [name, setName] = useState(""); 
  const [avatarUrl, setAvatarUrl] = useState("");
  const [savingLoading, setSavingLoading] = useState(false);
  
  // Modals & Dialogs
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [bugOpen, setBugOpen] = useState(false);
  const [bugMsg, setBugMsg] = useState("");
  const [bugLoading, setBugLoading] = useState(false);
  
  // Change Password State
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);

  // Copy ID State
  const [copiedUserId, setCopiedUserId] = useState(false);

  // Active Planner Currency Query
  const { data: userPlanners = [] } = useQuery({
    queryKey: ["user_planners_currency_profile", userPlannerIds],
    enabled: userPlannerIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("planners").select("id, currency, is_default").in("id", userPlannerIds);
      return data || [];
    },
  });

  const activePlanner = userPlanners.find((p: any) => p.is_default) || userPlanners[0];
  const currency = activePlanner?.currency || profile?.default_currency || "USD";

  // Financial Stats Query across all user planners using Monthly Allocations data
  const { data: financialStats = { netWorth: 0, monthlyIncome: 0, monthlyExpenses: 0 } } = useQuery({
    queryKey: ["financial_stats_profile", userPlannerIds],
    enabled: userPlannerIds.length > 0,
    queryFn: async () => {
      const now = new Date();
      const currentMonthYear = format(now, "yyyy-MM");
      const startMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split("T")[0];
      const endMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split("T")[0];

      const [
        { data: monthlyAllocations },
        { data: accounts },
        { data: investments },
        { data: monthIncomes },
        { data: monthExpenses },
        { data: allIncomes },
        { data: allExpenses },
      ] = await Promise.all([
        (supabase as any).from("monthly_allocations").select("*").in("planner_id", userPlannerIds),
        (supabase.from("accounts") as any).select("*").in("planner_id", userPlannerIds),
        supabase.from("investments").select("current_value").in("planner_id", userPlannerIds),
        supabase.from("income_entries").select("amount").in("planner_id", userPlannerIds).gte("date", startMonth).lte("date", endMonth),
        supabase.from("expense_entries").select("amount").in("planner_id", userPlannerIds).gte("date", startMonth).lte("date", endMonth),
        supabase.from("income_entries").select("amount").in("planner_id", userPlannerIds),
        supabase.from("expense_entries").select("amount").in("planner_id", userPlannerIds),
      ]);

      const allocations = (monthlyAllocations || []) as Array<{ month_year: string; allocation_type: string; amount: number }>;
      
      // Filter current month allocations if present, else fallback to most recent month
      let currentMonthAllocations = allocations.filter((a) => a.month_year === currentMonthYear);
      if (currentMonthAllocations.length === 0 && allocations.length > 0) {
        const sortedMonths = Array.from(new Set(allocations.map(a => a.month_year))).sort().reverse();
        if (sortedMonths.length > 0) {
          currentMonthAllocations = allocations.filter(a => a.month_year === sortedMonths[0]);
        }
      }

      // Calculate Monthly Income from Monthly Allocations (Earning type)
      const allocatedEarnings = currentMonthAllocations
        .filter((a) => a.allocation_type === "earning")
        .reduce((sum, a) => sum + Number(a.amount || 0), 0);

      const entryEarnings = (monthIncomes || []).reduce((sum, i) => sum + Number(i.amount || 0), 0);
      const monthlyIncome = allocatedEarnings > 0 ? allocatedEarnings : entryEarnings;

      // Calculate Monthly Expenses & Allocations from Monthly Tracking (all non-earning allocations: expenses, savings, investments, other)
      const allocatedExpenses = currentMonthAllocations
        .filter((a) => a.allocation_type !== "earning")
        .reduce((sum, a) => sum + Number(a.amount || 0), 0);

      const entryExpenses = (monthExpenses || []).reduce((sum, e) => sum + Number(e.amount || 0), 0);
      const monthlyExpenses = allocatedExpenses > 0 ? allocatedExpenses : entryExpenses;

      // Net Worth calculation: Liquid account balances + investment portfolio values
      const totalAccountBalances = (accounts || []).reduce((sum: number, a: any) => sum + Number(a.balance || a.opening_balance || 0), 0);
      const totalInvestmentVal = (investments || []).reduce((sum, i) => sum + Number(i.current_value || 0), 0);

      let netWorth = totalAccountBalances + totalInvestmentVal;
      if (netWorth === 0 && ((allIncomes?.length ?? 0) > 0 || (allExpenses?.length ?? 0) > 0)) {
        const totalInc = (allIncomes || []).reduce((sum, i) => sum + Number(i.amount || 0), 0);
        const totalExp = (allExpenses || []).reduce((sum, e) => sum + Number(e.amount || 0), 0);
        netWorth = totalInc - totalExp;
      }

      return {
        netWorth,
        monthlyIncome,
        monthlyExpenses,
      };
    },
  });

  // Recent Activity Log Timeline Query
  const { data: activityTimeline = [] } = useQuery({
    queryKey: ["activity_timeline_profile", userPlannerIds],
    enabled: userPlannerIds.length > 0,
    queryFn: async () => {
      const [
        { data: events },
        { data: incomes },
        { data: expenses },
      ] = await Promise.all([
        supabase.from("activity_events").select("*").in("planner_id", userPlannerIds).order("created_at", { ascending: false }).limit(5),
        supabase.from("income_entries").select("*").in("planner_id", userPlannerIds).order("date", { ascending: false }).limit(5),
        supabase.from("expense_entries").select("*").in("planner_id", userPlannerIds).order("date", { ascending: false }).limit(5),
      ]);

      const items: Array<{ id: string; type: string; title: string; subtitle: string; date: string; color: string }> = [];

      (events || []).forEach(ev => {
        items.push({
          id: `ev_${ev.id}`,
          type: "system",
          title: ev.title || "System Event",
          subtitle: ev.subtitle || ev.kind || "Activity logged",
          date: ev.created_at || new Date().toISOString(),
          color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
        });
      });

      (incomes || []).forEach(inc => {
        items.push({
          id: `inc_${inc.id}`,
          type: "income",
          title: inc.description || "Income Received",
          subtitle: `+${formatMoney(Number(inc.amount || 0), currency)}`,
          date: inc.date || inc.created_at || new Date().toISOString(),
          color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
        });
      });

      (expenses || []).forEach(exp => {
        items.push({
          id: `exp_${exp.id}`,
          type: "expense",
          title: exp.description || "Expense Logged",
          subtitle: `-${formatMoney(Number(exp.amount || 0), currency)}`,
          date: exp.date || exp.created_at || new Date().toISOString(),
          color: "text-rose-400 bg-rose-500/10 border-rose-500/20",
        });
      });

      if (items.length === 0) {
        items.push({
          id: "auth_log",
          type: "security",
          title: "Successful Sign In",
          subtitle: "Web session authenticated & verified",
          date: new Date().toISOString(),
          color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
        });
      }

      return items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 6);
    },
  });

  useEffect(() => { 
    if (profile) { 
      setName(profile.display_name ?? ""); 
      setAvatarUrl(profile.avatar_url ?? "");
    } 
  }, [profile]);

  const saveRef = useRef<() => void>(() => {});
  const discardRef = useRef<() => void>(() => {});

  const initialName = profile?.display_name ?? "";
  const initialAvatar = profile?.avatar_url ?? "";
  const hasUnsavedChanges =
    Boolean(profile) && (name !== initialName || avatarUrl !== initialAvatar);

  saveRef.current = save;
  discardRef.current = () => {
    setName(initialName);
    setAvatarUrl(initialAvatar);
    toast.info("Changes discarded");
  };

  useEffect(() => {
    if (hasUnsavedChanges) {
      setMobileDockSaveActions({
        hasChanges: true,
        saving: savingLoading,
        label: "Profile edited",
        onSave: () => saveRef.current(),
        onDiscard: () => discardRef.current(),
      });
    } else {
      setMobileDockSaveActions(null);
    }
  }, [hasUnsavedChanges, savingLoading]);

  useEffect(() => {
    return () => setMobileDockSaveActions(null);
  }, []);

  async function save() {
    try {
      setSavingLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      
      const { error } = await supabase.from("profiles").upsert({ 
        id: user.id,
        display_name: name, 
        avatar_url: avatarUrl,
      });
      
      if (error) throw error;
      
      toast.success("Profile saved successfully!");
      qc.invalidateQueries({ queryKey: ["profile"] });
      refetch();
    } catch (err: any) {
      toast.error(err.message || "Failed to save profile");
    } finally {
      setSavingLoading(false);
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    window.location.href = "/auth";
  }

  function generateAvatar() {
    const seed = Math.random().toString(36).substring(7);
    const newAvatar = `https://api.dicebear.com/7.x/notionists/svg?seed=${encodeURIComponent(seed)}`;
    setAvatarUrl(newAvatar);
    toast.info("Generated new avatar!");
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image file size must be less than 5MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        setAvatarUrl(result);
        toast.success("Custom avatar loaded! Click 'Save Changes' to save.");
      }
    };
    reader.readAsDataURL(file);
  };

  async function handleChangePassword() {
    if (!newPassword || newPassword.length < 6) {
      return toast.error("Password must be at least 6 characters");
    }
    if (newPassword !== confirmPassword) {
      return toast.error("Passwords do not match");
    }

    try {
      setPasswordLoading(true);
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      
      toast.success("Password updated successfully!");
      setPasswordOpen(false);
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      toast.error(err.message || "Failed to update password");
    } finally {
      setPasswordLoading(false);
    }
  }

  const handleCopyUserId = () => {
    if (profile?.id) {
      navigator.clipboard.writeText(profile.id);
      setCopiedUserId(true);
      toast.success("User ID copied to clipboard!");
      setTimeout(() => setCopiedUserId(false), 2000);
    }
  };

  const handleInviteAction = async (inviteId: string, action: 'accepted' | 'declined') => {
    const { error } = await (supabase as any).from("planner_invites").update({ status: action }).eq("id", inviteId);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (action === 'accepted') {
      const invite = pendingInvites.find((i: any) => i.id === inviteId);
      if (invite) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          await (supabase as any).from("planner_collaborators").insert({
            planner_id: invite.planner_id,
            user_id: user.id,
            role: invite.role,
          });
        }
      }
    }
    toast.success(`Invite ${action}`);
    refetchInvites();
  };

  async function submitBug() {
    if (!bugMsg) return;
    setBugLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setBugLoading(false);
      toast.error("You must be logged in to submit a bug report");
      return;
    }
    const logs = JSON.stringify((window as any).__APP_LOGS__ || []);
    const { error } = await (supabase as any).from("bug_reports").insert({
      user_id: user.id,
      message: bugMsg,
      logs: logs
    });
    setBugLoading(false);
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Bug report submitted. Thank you!");
      setBugOpen(false);
      setBugMsg("");
    }
  }

  return (
    <SidebarProvider defaultOpen>
      <div className="min-h-screen flex w-full bg-background pb-[80px] md:pb-0 font-['Questrial',_sans-serif]">
        <div className="hidden md:flex">
          <AppSidebar />
        </div>
        <SidebarInset className="flex-1 min-w-0">
          <header className="hidden md:flex sticky top-0 z-20 h-14 items-center gap-3 px-4 border-b border-hairline bg-background/80 backdrop-blur-xl">
            <SidebarTrigger />
            <div className="text-sm text-muted-foreground">Profile & Account</div>
          </header>

          {/* Mobile Top Bar */}
          <header className="md:hidden sticky top-0 z-20 h-14 flex items-center justify-center px-4 border-b border-white/5 bg-background/90 backdrop-blur-xl">
            <div className="font-display font-medium text-base">Profile</div>
          </header>

          <main className="tab-stagger p-4 md:p-8 max-w-6xl mx-auto w-full space-y-6 lg:space-y-8 min-w-0">
            {/* Header section */}
            <div className="flex flex-col sm:flex-row items-center sm:items-start justify-between gap-4 text-center sm:text-left border-b border-white/[0.06] pb-6">
              <div className="flex flex-col items-center sm:items-start">
                <div className="flex items-center justify-center sm:justify-start gap-3 flex-wrap">
                  <span className="liquid-glass h-9 w-9 rounded-2xl inline-flex items-center justify-center shrink-0">
                    <User className="h-4.5 w-4.5 text-[#3DDC97]" />
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl md:text-4xl tracking-tight text-white font-semibold">Account Profile</h1>
                  <span className="liquid-glass hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium text-[#3DDC97]">
                    <ShieldCheck className="w-3.5 h-3.5" /> Capient Pro Beta
                  </span>
                </div>
                <p className="text-muted-foreground text-xs sm:text-sm mt-1.5">Manage your avatar, identity, security, and preferences.</p>
              </div>
              
              <div className="hidden sm:flex items-center gap-2.5 shrink-0">
                <Button variant="ghost" onClick={() => setSignOutOpen(true)} className="liquid-glass press rounded-full text-white/80 hover:text-white h-10 px-4 text-xs font-medium border-0">
                  <LogOut className="w-3.5 h-3.5 mr-2" /> Sign out
                </Button>
                <Button onClick={save} disabled={savingLoading} className="press bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black px-6 h-10 rounded-full font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-xs shadow-[0_6px_22px_rgba(61,220,151,0.28)]">
                  {savingLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  Save Changes
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7">
              
              {/* Left Column: Identity & Financial Overview */}
              <div className="col-span-1 lg:col-span-7 space-y-6 lg:space-y-7 min-w-0">
                
                {/* Hero ID Card */}
                <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-b from-[#161918] via-[#111312] to-[#0c0e0d] p-6 md:p-7 group min-w-0 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
                  <div
                    aria-hidden
                    className="glass-border-fade"
                    style={{ background: "radial-gradient(circle at 0% 0%, rgba(61,220,151,0.65) 0%, rgba(61,220,151,0.18) 32%, rgba(255,255,255,0.06) 60%, transparent 90%)" }}
                  />
                  <div className="pointer-events-none absolute -top-16 -left-16 h-44 w-56 rounded-full bg-[#3DDC97]/12 blur-3xl" />

                  <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start gap-6 md:gap-7 min-w-0 text-center sm:text-left">
                    {/* Avatar with options */}
                    <div className="flex flex-col items-center gap-3 shrink-0 mx-auto sm:mx-0">
                      <div className="relative flex-shrink-0 group/avatar cursor-pointer" onClick={generateAvatar}>
                        <Avatar className="h-28 w-28 md:h-30 md:w-30 border-[3px] border-white/15 ring-2 ring-[#3DDC97]/25 shadow-2xl transition-transform duration-300 group-hover/avatar:scale-105">
                          <AvatarImage src={avatarUrl} />
                          <AvatarFallback className="text-4xl bg-[#3DDC97]/15 text-[#3DDC97] font-medium">
                            {name.charAt(0).toUpperCase() || "U"}
                          </AvatarFallback>
                        </Avatar>
                        <div className="hidden md:flex absolute inset-0 rounded-full bg-black/50 items-center justify-center opacity-0 group-hover/avatar:opacity-100 transition-opacity backdrop-blur-sm">
                          <Dice5 className="text-white h-7 w-7" />
                        </div>
                      </div>

                      {/* Avatar Action Buttons */}
                      <div className="flex items-center gap-2">
                        <Button 
                          type="button" 
                          size="sm" 
                          variant="ghost" 
                          onClick={generateAvatar} 
                          className="liquid-glass press h-8 px-3 text-xs rounded-full border-0 text-white/90 hover:text-white gap-1.5"
                          title="Generate random avatar"
                        >
                          <Dice5 className="w-3.5 h-3.5 text-[#3DDC97]" /> Randomize
                        </Button>
                        <Button 
                          type="button" 
                          size="sm" 
                          variant="ghost" 
                          onClick={() => fileInputRef.current?.click()} 
                          className="liquid-glass press h-8 px-3 text-xs rounded-full border-0 text-white/90 hover:text-white gap-1.5"
                          title="Upload custom photo"
                        >
                          <Upload className="w-3.5 h-3.5 text-sky-400" /> Upload
                        </Button>
                        <input 
                          type="file" 
                          ref={fileInputRef} 
                          onChange={handleFileUpload} 
                          accept="image/*" 
                          className="hidden" 
                        />
                      </div>

                      {/* Preset Avatars Row */}
                      <div className="flex items-center gap-1.5 pt-0.5 flex-wrap justify-center">
                        {PRESET_AVATARS.map((pUrl, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setAvatarUrl(pUrl)}
                            className={`press w-7 h-7 rounded-full border transition-all overflow-hidden ${avatarUrl === pUrl ? 'border-[#3DDC97] ring-2 ring-[#3DDC97]/40 scale-105' : 'border-white/15 hover:border-white/40 opacity-75 hover:opacity-100'}`}
                          >
                            <img src={pUrl} alt="preset" className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>
                    </div>
                    
                    {/* User Info & Editable Name */}
                    <div className="flex-1 w-full text-center sm:text-left space-y-4 min-w-0 flex flex-col items-center sm:items-start">
                      <div className="w-full flex flex-col items-center sm:items-start">
                        <div className="flex items-center justify-center sm:justify-start gap-2 relative max-w-full w-full">
                          <Input 
                            value={name} 
                            onChange={e => setName(e.target.value)} 
                            className="text-xl md:text-2xl font-display font-semibold text-white bg-transparent border-transparent hover:border-white/10 focus-visible:ring-1 focus-visible:ring-[#3DDC97] h-auto py-1 px-2 text-center sm:text-left truncate w-full max-w-xs sm:max-w-full rounded-xl"
                            placeholder="Your Name" 
                          />
                          <Pencil className="h-3.5 w-3.5 text-white/35 shrink-0" />
                        </div>

                        <div className="flex items-center justify-center sm:justify-start gap-2 px-1 mt-1 flex-wrap w-full">
                          <span className="text-sm text-white/70 font-medium truncate max-w-[220px]">{profile?.email}</span>
                          <span className="liquid-glass inline-flex items-center gap-1 text-[11px] text-[#3DDC97] px-2.5 py-0.5 rounded-full font-medium shrink-0">
                            <ShieldCheck className="w-3 h-3" /> Verified
                          </span>
                        </div>
                      </div>

                      {/* User ID Copy Row */}
                      <div className="flex items-center justify-between gap-2 rounded-full bg-[#0b0e0d] border border-white/[0.08] pl-3.5 pr-1.5 py-1.5 text-xs min-w-0 w-full max-w-md">
                        <span className="text-white/50 font-mono shrink-0 text-[11px]">ID</span>
                        <span className="text-white/85 font-mono truncate flex-1 min-w-0 text-center sm:text-left text-[11px]">{profile?.id || "—"}</span>
                        <Button 
                          type="button" 
                          variant="ghost" 
                          size="icon" 
                          onClick={handleCopyUserId} 
                          className="liquid-glass press h-7 w-7 rounded-full text-zinc-300 hover:text-white shrink-0 border-0"
                        >
                          {copiedUserId ? <Check className="w-3.5 h-3.5 text-[#3DDC97]" /> : <Copy className="w-3.5 h-3.5" />}
                        </Button>
                      </div>

                      {/* Membership Metadata */}
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-0.5 min-w-0 w-full">
                        <div className="flex items-center gap-2 rounded-full bg-white/[0.04] border border-white/[0.08] px-3.5 py-1.5 shrink-0">
                          <Calendar className="h-3.5 w-3.5 text-[#3DDC97] shrink-0" />
                          <span className="text-xs text-white/85 font-medium whitespace-nowrap">
                            Member since {format(new Date(profile?.created_at || Date.now()), "MMM yyyy")}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 rounded-full bg-white/[0.04] border border-white/[0.08] px-3.5 py-1.5 shrink-0">
                          <Briefcase className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                          <span className="text-xs text-white/85 font-medium whitespace-nowrap">
                            {plannersCount} {plannersCount === 1 ? "Workspace" : "Workspaces"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Financial Overview Card */}
                <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-b from-[#151817] via-[#101312] to-[#0c0e0d] p-6 md:p-7 min-w-0 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
                   <div
                     aria-hidden
                     className="glass-border-fade"
                     style={{ background: "radial-gradient(circle at 0% 0%, rgba(61,220,151,0.4) 0%, rgba(255,255,255,0.06) 42%, transparent 88%)" }}
                   />
                   <div className="flex items-center gap-2.5 mb-5 relative z-10">
                     <span className="liquid-glass h-9 w-9 rounded-2xl inline-flex items-center justify-center shrink-0">
                       <CreditCard className="h-4.5 w-4.5 text-[#3DDC97]" />
                     </span>
                     <h2 className="text-lg font-['Samsung_Sharp_Sans',_sans-serif] font-semibold tracking-wide text-white">Financial Overview</h2>
                   </div>
                   
                   <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 relative z-10">
                     <div className="relative overflow-hidden rounded-[22px] bg-gradient-to-br from-blue-500/[0.08] via-[#121518] to-[#0c0e10] p-4 min-w-0">
                       <div
                         aria-hidden
                         className="glass-border-fade"
                         style={{ background: "radial-gradient(circle at 100% 0%, rgba(96,165,250,0.68) 0%, rgba(96,165,250,0.2) 32%, rgba(255,255,255,0.05) 60%, transparent 90%)" }}
                       />
                       <div className="pointer-events-none absolute -top-8 -right-8 h-20 w-20 rounded-full bg-blue-500/15 blur-xl" />
                       <div className="text-[10.5px] uppercase tracking-[0.1em] text-blue-400/90 font-semibold whitespace-nowrap overflow-hidden text-ellipsis relative z-10">Net Worth</div>
                       <div className="font-display text-base sm:text-lg lg:text-xl font-bold bg-gradient-to-b from-blue-400 to-white bg-clip-text text-transparent tracking-tight whitespace-nowrap overflow-hidden text-ellipsis mt-2 tabular-nums relative z-10" title={formatMoney(financialStats.netWorth, currency)}>
                         {formatMoney(financialStats.netWorth, currency)}
                       </div>
                     </div>

                     <div className="relative overflow-hidden rounded-[22px] bg-gradient-to-br from-[#3DDC97]/[0.09] via-[#101614] to-[#0c0e0d] p-4 min-w-0">
                       <div
                         aria-hidden
                         className="glass-border-fade"
                         style={{ background: "radial-gradient(circle at 100% 0%, rgba(61,220,151,0.7) 0%, rgba(61,220,151,0.22) 32%, rgba(255,255,255,0.05) 60%, transparent 90%)" }}
                       />
                       <div className="pointer-events-none absolute -top-8 -right-8 h-20 w-20 rounded-full bg-[#3DDC97]/15 blur-xl" />
                       <div className="text-[10.5px] uppercase tracking-[0.1em] text-[#3DDC97]/90 font-semibold whitespace-nowrap overflow-hidden text-ellipsis relative z-10">Monthly Income</div>
                       <div className="font-display text-base sm:text-lg lg:text-xl font-bold bg-gradient-to-b from-[#3DDC97] to-white bg-clip-text text-transparent tracking-tight whitespace-nowrap overflow-hidden text-ellipsis mt-2 tabular-nums relative z-10" title={`+${formatMoney(financialStats.monthlyIncome, currency)}`}>
                         +{formatMoney(financialStats.monthlyIncome, currency)}
                       </div>
                     </div>

                     <div className="relative overflow-hidden rounded-[22px] bg-gradient-to-br from-rose-500/[0.09] via-[#171113] to-[#0d0c0d] p-4 min-w-0">
                       <div
                         aria-hidden
                         className="glass-border-fade"
                         style={{ background: "radial-gradient(circle at 100% 0%, rgba(255,51,102,0.7) 0%, rgba(255,51,102,0.22) 32%, rgba(255,255,255,0.05) 60%, transparent 90%)" }}
                       />
                       <div className="pointer-events-none absolute -top-8 -right-8 h-20 w-20 rounded-full bg-red-500/15 blur-xl" />
                       <div className="text-[10.5px] uppercase tracking-[0.1em] text-red-400/90 font-semibold whitespace-nowrap overflow-hidden text-ellipsis relative z-10">Monthly Expenses</div>
                       <div className="font-display text-base sm:text-lg lg:text-xl font-bold bg-gradient-to-b from-rose-400 to-white bg-clip-text text-transparent tracking-tight whitespace-nowrap overflow-hidden text-ellipsis mt-2 tabular-nums relative z-10" title={`-${formatMoney(financialStats.monthlyExpenses, currency)}`}>
                         -{formatMoney(financialStats.monthlyExpenses, currency)}
                       </div>
                     </div>
                   </div>
                </section>

                {/* Pending Invites */}
                {pendingInvites.length > 0 && (
                  <section className="space-y-3.5">
                    <h2 className="text-xs font-semibold tracking-wider uppercase text-foreground/80 flex items-center gap-2 pl-2">
                      <Mail className="h-4 w-4 text-[#3DDC97]" /> Pending Invitations
                    </h2>
                    <div className="space-y-2.5">
                      {pendingInvites.map((inv: any) => (
                        <div key={inv.id} className="relative overflow-hidden rounded-[24px] bg-gradient-to-b from-[#151817] via-[#101312] to-[#0c0e0d] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_16px_40px_rgba(0,0,0,0.4)]">
                          <div
                            aria-hidden
                            className="glass-border-fade"
                            style={{ background: "radial-gradient(circle at 0% 0%, rgba(61,220,151,0.65) 0%, rgba(61,220,151,0.18) 32%, rgba(255,255,255,0.05) 60%, transparent 90%)" }}
                          />
                          <div className="relative z-10">
                            <h3 className="text-foreground font-medium text-base">{inv.planners?.name}</h3>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              You have been invited as a <span className="capitalize font-medium text-[#3DDC97]">{inv.role}</span>.
                            </p>
                          </div>
                          <div className="flex items-center gap-2 relative z-10">
                            <Button size="sm" className="press bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-bold px-4 h-8 rounded-full text-xs" onClick={() => handleInviteAction(inv.id, 'accepted')}>Accept</Button>
                            <Button size="sm" variant="ghost" className="liquid-glass press text-red-400 hover:text-red-300 rounded-full h-8 px-3.5 text-xs border-0" onClick={() => handleInviteAction(inv.id, 'declined')}>Decline</Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

              </div>

              {/* Right Column: Security & Preferences */}
              <div className="col-span-1 lg:col-span-5 space-y-6 lg:space-y-7 min-w-0">
                
                {/* Security Section */}
                <section className="relative rounded-[28px] bg-gradient-to-b from-[#151817] via-[#101312] to-[#0c0e0d] overflow-hidden min-w-0 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
                  <div
                    aria-hidden
                    className="glass-border-fade"
                    style={{ background: "radial-gradient(circle at 0% 0%, rgba(56,189,248,0.45) 0%, rgba(255,255,255,0.06) 42%, transparent 88%)" }}
                  />
                  <div className="p-6 md:p-7 border-b border-white/[0.06] relative z-10">
                    <div className="flex items-center gap-2.5 mb-2">
                      <span className="liquid-glass h-9 w-9 rounded-2xl inline-flex items-center justify-center shrink-0">
                        <Shield className="h-4.5 w-4.5 text-sky-400" />
                      </span>
                      <h2 className="text-lg font-['Samsung_Sharp_Sans',_sans-serif] font-semibold tracking-wide text-white">Security & Credentials</h2>
                    </div>
                    <p className="text-xs sm:text-sm text-muted-foreground">Manage password, authentication methods, and security preferences.</p>
                  </div>
                  
                  <div className="p-2.5 space-y-1 relative z-10">
                    {/* Change Password row */}
                    <div 
                      onClick={() => setPasswordOpen(true)}
                      className="press flex items-center justify-between p-3.5 rounded-2xl hover:bg-white/[0.06] transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="liquid-glass h-10 w-10 rounded-2xl flex items-center justify-center text-sky-400 shrink-0">
                          <Key className="h-4.5 w-4.5" />
                        </div>
                        <div>
                          <div className="font-medium text-sm text-white group-hover:text-sky-300 transition-colors">Change Password</div>
                          <div className="text-xs text-muted-foreground">Update your login security credentials</div>
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-white transition-colors" />
                    </div>

                    {/* 2FA Row */}
                    <div className="flex items-center justify-between p-3.5 rounded-2xl hover:bg-white/[0.03] transition-colors group">
                      <div className="flex items-center gap-3.5">
                        <div className="liquid-glass h-10 w-10 rounded-2xl flex items-center justify-center text-cyan-400 shrink-0">
                          <Fingerprint className="h-4.5 w-4.5" />
                        </div>
                        <div>
                          <div className="font-medium text-sm text-white">Two-Factor Auth</div>
                          <div className="text-xs text-muted-foreground">Add TOTP app verification</div>
                        </div>
                      </div>
                      <div className="liquid-glass px-2.5 py-0.5 rounded-full text-[10px] uppercase tracking-wider font-semibold text-white/70">Coming Soon</div>
                    </div>

                    {/* Session Security */}
                    <div className="flex items-center justify-between p-3.5 rounded-2xl hover:bg-white/[0.03] transition-colors group">
                      <div className="flex items-center gap-3.5">
                        <div className="liquid-glass h-10 w-10 rounded-2xl flex items-center justify-center text-[#3DDC97] shrink-0">
                          <Lock className="h-4.5 w-4.5" />
                        </div>
                        <div>
                          <div className="font-medium text-sm text-white">Session Security</div>
                          <div className="text-xs text-muted-foreground">Active Web Session</div>
                        </div>
                      </div>
                      <span className="liquid-glass text-xs text-[#3DDC97] font-medium px-2.5 py-0.5 rounded-full">Active</span>
                    </div>
                  </div>
                </section>

                {/* Preferences Link */}
                <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-b from-[#151817] via-[#101312] to-[#0c0e0d] p-6 md:p-7 min-w-0 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
                  <div
                    aria-hidden
                    className="glass-border-fade"
                    style={{ background: "radial-gradient(circle at 0% 0%, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.06) 40%, transparent 88%)" }}
                  />
                  <div className="flex items-center gap-2.5 mb-2.5 relative z-10">
                    <span className="liquid-glass h-9 w-9 rounded-2xl inline-flex items-center justify-center shrink-0">
                      <Settings className="h-4.5 w-4.5 text-zinc-200" />
                    </span>
                    <h2 className="text-lg font-['Samsung_Sharp_Sans',_sans-serif] font-semibold tracking-wide text-white">App Preferences</h2>
                  </div>
                  <p className="text-xs sm:text-sm text-muted-foreground mb-5 relative z-10">Customize default currency, UI theme mode, and notification sounds.</p>
                  <Link to="/app/preferences" className="liquid-glass press w-full inline-flex items-center justify-between h-11 px-4 rounded-full text-xs sm:text-sm font-medium text-white transition-colors relative z-10">
                    Open Preferences <ArrowRight className="h-4 w-4 text-white/70" />
                  </Link>
                </section>

              </div>
            </div>

            {/* Bottom Row: Activity Timeline & Admin Panel */}
            <div className={`grid grid-cols-1 ${profile?.email === 'hasanalijaffe@gmail.com' ? 'md:grid-cols-2' : ''} gap-6 lg:gap-7 min-w-0`}>
                
                {/* Recent Activity Log Vertical Timeline */}
                <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-b from-[#151817] via-[#101312] to-[#0c0e0d] p-6 md:p-7 min-w-0 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
                  <div
                    aria-hidden
                    className="glass-border-fade"
                    style={{ background: "radial-gradient(circle at 0% 0%, rgba(61,220,151,0.38) 0%, rgba(255,255,255,0.06) 40%, transparent 88%)" }}
                  />
                  <div className="flex items-center gap-2.5 mb-6 relative z-10">
                    <span className="liquid-glass h-9 w-9 rounded-2xl inline-flex items-center justify-center shrink-0">
                      <History className="h-4.5 w-4.5 text-[#3DDC97]" />
                    </span>
                    <h2 className="text-lg font-['Samsung_Sharp_Sans',_sans-serif] font-semibold tracking-wide text-white">Recent Activity Log</h2>
                  </div>
                  
                  <div className="relative border-l border-white/10 ml-4 pl-6 space-y-5 z-10">
                    {activityTimeline.map((item) => {
                      const Icon = item.type === 'income' ? ArrowDownLeft : item.type === 'expense' ? ArrowUpRight : item.type === 'security' ? Smartphone : item.type === 'system' ? ShieldCheck : Activity;
                      return (
                        <div key={item.id} className="relative group transition-all">
                          {/* Node dot on vertical stem line */}
                          <div className={`liquid-glass absolute -left-[37px] top-2 h-6 w-6 rounded-full flex items-center justify-center transition-transform group-hover:scale-110 ${item.type === 'expense' ? 'text-rose-400' : 'text-[#3DDC97]'}`}>
                            <Icon className="w-3.5 h-3.5" />
                          </div>

                          <div className="bg-[#151817] border border-white/[0.06] hover:border-white/[0.12] p-3.5 rounded-2xl transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-white tracking-wide truncate">{item.title}</span>
                                <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.08] text-white/70 shrink-0">
                                  {item.type}
                                </span>
                              </div>
                              <p className="text-xs text-muted-foreground mt-0.5 truncate">{item.subtitle}</p>
                            </div>
                            <div className="text-[11px] text-muted-foreground/70 whitespace-nowrap shrink-0">
                              {format(new Date(item.date), "MMM d, h:mm a")}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Admin Settings Card */}
                {profile?.email === 'hasanalijaffe@gmail.com' && (
                  <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#3DDC97]/[0.1] via-[#111715] to-[#0b0e0d] p-6 md:p-7 flex flex-col min-w-0 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
                    <div
                      aria-hidden
                      className="glass-border-fade"
                      style={{ background: "radial-gradient(circle at 0% 0%, rgba(61,220,151,0.72) 0%, rgba(61,220,151,0.22) 30%, rgba(255,255,255,0.06) 60%, transparent 90%)" }}
                    />
                    <div className="pointer-events-none absolute -top-12 -left-12 h-36 w-48 rounded-full bg-[#3DDC97]/14 blur-2xl" />
                    <div className="flex items-center gap-2.5 mb-2.5 relative z-10">
                      <span className="liquid-glass h-9 w-9 rounded-2xl inline-flex items-center justify-center shrink-0">
                        <ShieldCheck className="h-4.5 w-4.5 text-[#3DDC97]" />
                      </span>
                      <h2 className="text-lg font-['Samsung_Sharp_Sans',_sans-serif] font-semibold tracking-wide text-[#3DDC97]">Admin Control Panel</h2>
                    </div>
                    <p className="text-xs sm:text-sm text-white/70 mb-6 flex-1 relative z-10">
                      Manage system settings, review bug reports, and inspect contact inquiries.
                    </p>
                    <Link to="/app/admin" className="press w-full inline-flex items-center justify-center h-11 px-5 rounded-full bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-xs mt-auto transition-colors relative z-10 shadow-[0_6px_22px_rgba(61,220,151,0.28)]">
                      Open Admin Panel
                    </Link>
                  </section>
                )}
            </div>

            {/* Mobile Actions */}
            <div className="sm:hidden flex flex-col gap-3 pt-4 pb-8">
              <Button onClick={save} disabled={savingLoading} className="press bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black w-full h-11 rounded-full font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-xs shadow-[0_6px_22px_rgba(61,220,151,0.28)]">
                {savingLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Save Changes
              </Button>
              <Button variant="ghost" onClick={() => setSignOutOpen(true)} className="liquid-glass press text-white/80 hover:text-white w-full h-11 rounded-full border-0 text-xs">
                <LogOut className="w-4 h-4 mr-2" /> Sign out
              </Button>
            </div>
            
            {/* Bug Report Floating Trigger */}
            <div className="fixed bottom-24 md:bottom-8 right-4 md:right-8 z-40">
              <Dialog open={bugOpen} onOpenChange={setBugOpen}>
                <DialogTrigger asChild>
                  <Button size="icon" className="liquid-glass press h-12 w-12 rounded-full text-[#3DDC97] hover:text-white border-0 shadow-2xl">
                    <Bug className="h-5 w-5" />
                  </Button>
                </DialogTrigger>
                <DialogContent className="liquid-glass-dropdown text-white !rounded-[26px] max-w-[350px] sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle className="text-base sm:text-lg font-['Samsung_Sharp_Sans',_sans-serif] font-bold tracking-tight flex items-center gap-2.5">
                      <span className="liquid-glass h-8 w-8 rounded-xl inline-flex items-center justify-center shrink-0">
                        <Bug className="w-4 h-4 text-[#3DDC97]" />
                      </span>
                      Report a Bug / Feedback
                    </DialogTitle>
                  </DialogHeader>
                  <div className="flex flex-col gap-3.5 py-2">
                    <Textarea 
                      placeholder="What issue did you encounter or what feature would you like to see?" 
                      value={bugMsg} 
                      onChange={e => setBugMsg(e.target.value)} 
                      className="min-h-[110px] bg-black/40 border-white/15 rounded-2xl resize-none text-xs sm:text-sm" 
                    />
                    <p className="liquid-glass text-[11px] text-white/70 p-3 rounded-2xl">
                      Diagnostics and app logs will be securely attached to your report.
                    </p>
                    <Button onClick={submitBug} disabled={bugLoading || !bugMsg} className="press bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black w-full h-10 rounded-full font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-xs">
                      {bugLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : "Submit Report"}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </main>
        </SidebarInset>
        <MobileBottomNav />
      </div>

      {/* Change Password Dialog */}
      <Dialog open={passwordOpen} onOpenChange={setPasswordOpen}>
        <DialogContent className="liquid-glass-dropdown text-white !rounded-[26px] max-w-[350px] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg font-['Samsung_Sharp_Sans',_sans-serif] font-bold tracking-tight text-white flex items-center gap-2.5">
              <span className="liquid-glass h-8 w-8 rounded-xl inline-flex items-center justify-center shrink-0">
                <Key className="w-4 h-4 text-sky-400" />
              </span>
              Change Password
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Enter your new password below to update your login credentials.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3.5 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-white/80">New Password</label>
              <Input 
                type="password" 
                placeholder="At least 6 characters" 
                value={newPassword} 
                onChange={e => setNewPassword(e.target.value)} 
                className="bg-black/40 border-white/15 h-10 rounded-full px-4 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-white/80">Confirm New Password</label>
              <Input 
                type="password" 
                placeholder="Re-enter new password" 
                value={confirmPassword} 
                onChange={e => setConfirmPassword(e.target.value)} 
                className="bg-black/40 border-white/15 h-10 rounded-full px-4 text-xs"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="ghost" onClick={() => setPasswordOpen(false)} className="liquid-glass press rounded-full border-0 text-xs h-9 px-4">Cancel</Button>
            <Button onClick={handleChangePassword} disabled={passwordLoading} className="press bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-['Samsung_Sharp_Sans',_sans-serif] font-bold rounded-full text-xs h-9 px-4">
              {passwordLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : "Update Password"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Sign Out Confirmation Dialog */}
      <AlertDialog open={signOutOpen} onOpenChange={setSignOutOpen}>
        <AlertDialogContent className="liquid-glass-dropdown !rounded-[26px] max-w-[340px] sm:max-w-[400px]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white font-['Samsung_Sharp_Sans',_sans-serif]">Are you sure you want to sign out?</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground text-xs sm:text-sm">
              You will be logged out of your session and returned to the login screen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-2">
            <AlertDialogCancel className="liquid-glass press rounded-full border-0 text-white hover:text-white h-9 px-4 text-xs">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={signOut} className="press bg-red-500 hover:bg-red-600 text-white rounded-full h-9 px-4 text-xs font-bold">
              Sign out
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SidebarProvider>
  );
}
