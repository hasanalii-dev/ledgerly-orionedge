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
    toast.info("Generated new Notionist avatar!");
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

          <main className="p-4 md:p-8 max-w-6xl mx-auto w-full space-y-8 min-w-0">
            {/* Header section */}
            <div className="flex flex-col sm:flex-row items-center sm:items-start justify-between gap-4 text-center sm:text-left">
              <div className="flex flex-col items-center sm:items-start">
                <div className="flex items-center justify-center sm:justify-start gap-3 flex-wrap">
                  <h1 className="font-display text-3xl md:text-4xl tracking-tight text-white font-semibold">Account Profile</h1>
                  <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <ShieldCheck className="w-3.5 h-3.5" /> Capient Pro Beta
                  </span>
                </div>
                <p className="text-muted-foreground text-sm mt-1">Manage your avatar, identity, security, and preferences.</p>
              </div>
              
              <div className="hidden sm:flex items-center gap-3 shrink-0">
                <Button variant="ghost" onClick={() => setSignOutOpen(true)} className="text-muted-foreground hover:text-white">
                  <LogOut className="w-4 h-4 mr-2" /> Sign out
                </Button>
                <Button onClick={save} disabled={savingLoading} className="glow-emerald px-8 h-10 rounded-xl font-medium">
                  {savingLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  Save Changes
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
              
              {/* Left Column: Identity & Financial Overview */}
              <div className="col-span-1 lg:col-span-7 space-y-6 lg:space-y-8 min-w-0">
                
                {/* Hero ID Card */}
                <section className="relative overflow-hidden rounded-[32px] border border-white/10 bg-card/60 backdrop-blur-xl shadow-xl p-6 md:p-8 group min-w-0">
                  <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start gap-6 md:gap-8 min-w-0 text-center sm:text-left">
                    {/* Avatar with options */}
                    <div className="flex flex-col items-center gap-3 shrink-0 mx-auto sm:mx-0">
                      <div className="relative flex-shrink-0 group/avatar cursor-pointer" onClick={generateAvatar}>
                        <Avatar className="h-28 w-28 md:h-32 md:w-32 border-[4px] md:border-[6px] border-background/50 shadow-2xl transition-transform duration-300 group-hover/avatar:scale-105">
                          <AvatarImage src={avatarUrl} />
                          <AvatarFallback className="text-4xl bg-primary/20 text-primary font-medium">
                            {name.charAt(0).toUpperCase() || "U"}
                          </AvatarFallback>
                        </Avatar>
                        <div className="hidden md:flex absolute inset-0 rounded-full bg-black/50 items-center justify-center opacity-0 group-hover/avatar:opacity-100 transition-opacity backdrop-blur-sm">
                          <Dice5 className="text-white h-8 w-8" />
                        </div>
                      </div>

                      {/* Avatar Action Buttons */}
                      <div className="flex items-center gap-2">
                        <Button 
                          type="button" 
                          size="sm" 
                          variant="outline" 
                          onClick={generateAvatar} 
                          className="h-8 text-xs rounded-lg border-white/10 hover:bg-white/5 gap-1.5"
                          title="Generate random Notionist avatar"
                        >
                          <Dice5 className="w-3.5 h-3.5 text-emerald-400" /> Randomize
                        </Button>
                        <Button 
                          type="button" 
                          size="sm" 
                          variant="outline" 
                          onClick={() => fileInputRef.current?.click()} 
                          className="h-8 text-xs rounded-lg border-white/10 hover:bg-white/5 gap-1.5"
                          title="Upload custom photo"
                        >
                          <Upload className="w-3.5 h-3.5 text-blue-400" /> Upload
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
                      <div className="flex items-center gap-1.5 pt-1 flex-wrap justify-center">
                        {PRESET_AVATARS.map((pUrl, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setAvatarUrl(pUrl)}
                            className={`w-7 h-7 rounded-full border transition-all overflow-hidden ${avatarUrl === pUrl ? 'border-emerald-400 ring-2 ring-emerald-400/40 scale-105' : 'border-white/10 hover:border-white/40 opacity-70 hover:opacity-100'}`}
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
                            className="text-xl md:text-2xl font-display font-medium text-white bg-transparent border-transparent hover:border-white/10 focus-visible:ring-1 focus-visible:ring-primary h-auto py-1 px-2 text-center sm:text-left truncate w-full max-w-xs sm:max-w-full"
                            placeholder="Your Name" 
                          />
                          <Pencil className="h-4 w-4 text-white/30 shrink-0" />
                        </div>

                        <div className="flex items-center justify-center sm:justify-start gap-2 px-1 mt-1 flex-wrap w-full">
                          <span className="text-sm text-white/70 font-medium truncate max-w-[220px]">{profile?.email}</span>
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full font-medium shrink-0">
                            <ShieldCheck className="w-3 h-3" /> Verified
                          </span>
                        </div>
                      </div>

                      {/* User ID Copy Row */}
                      <div className="flex items-center justify-between gap-2 bg-white/[0.03] border border-white/5 rounded-xl px-3 py-2 text-xs min-w-0 w-full max-w-md">
                        <span className="text-muted-foreground font-mono shrink-0">ID:</span>
                        <span className="text-white/80 font-mono truncate flex-1 min-w-0 text-center sm:text-left">{profile?.id || "—"}</span>
                        <Button 
                          type="button" 
                          variant="ghost" 
                          size="icon" 
                          onClick={handleCopyUserId} 
                          className="h-6 w-6 text-zinc-400 hover:text-white shrink-0"
                        >
                          {copiedUserId ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        </Button>
                      </div>

                      {/* Membership Metadata */}
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-1 min-w-0 w-full">
                        <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-full px-3.5 py-1.5 backdrop-blur-md shrink-0">
                          <Calendar className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                          <span className="text-xs text-white/80 font-medium whitespace-nowrap">
                            Member since {format(new Date(profile?.created_at || Date.now()), "MMM yyyy")}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-full px-3.5 py-1.5 backdrop-blur-md shrink-0">
                          <Briefcase className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                          <span className="text-xs text-white/80 font-medium whitespace-nowrap">
                            {plannersCount} {plannersCount === 1 ? "Workspace" : "Workspaces"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Financial Overview Card */}
                <section className="relative overflow-hidden rounded-[32px] border border-white/10 bg-card shadow-xl p-6 md:p-8 min-w-0">
                   <div className="flex items-center gap-2 mb-6">
                     <CreditCard className="h-5 w-5 text-primary" />
                     <h2 className="text-lg font-semibold tracking-wide text-white">Financial Overview</h2>
                   </div>
                   
                   <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4">
                     <div className="space-y-1.5 p-4 rounded-2xl bg-white/[0.02] border border-white/5 min-w-0 overflow-hidden">
                       <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold whitespace-nowrap overflow-hidden text-ellipsis">Net Worth</div>
                       <div className="font-display text-sm sm:text-base lg:text-lg xl:text-xl font-bold text-blue-400 tracking-tight whitespace-nowrap overflow-hidden text-ellipsis" title={formatMoney(financialStats.netWorth, currency)}>
                         {formatMoney(financialStats.netWorth, currency)}
                       </div>
                     </div>
                     <div className="space-y-1.5 p-4 rounded-2xl bg-[#3DDC97]/5 border border-[#3DDC97]/10 min-w-0 overflow-hidden">
                       <div className="text-[11px] uppercase tracking-wider text-[#3DDC97]/70 font-semibold whitespace-nowrap overflow-hidden text-ellipsis">Monthly Income</div>
                       <div className="font-display text-sm sm:text-base lg:text-lg xl:text-xl font-bold text-[#3DDC97] tracking-tight whitespace-nowrap overflow-hidden text-ellipsis" title={`+${formatMoney(financialStats.monthlyIncome, currency)}`}>
                         +{formatMoney(financialStats.monthlyIncome, currency)}
                       </div>
                     </div>
                     <div className="space-y-1.5 p-4 rounded-2xl bg-red-500/5 border border-red-500/10 min-w-0 overflow-hidden">
                       <div className="text-[11px] uppercase tracking-wider text-red-400/70 font-semibold whitespace-nowrap overflow-hidden text-ellipsis">Monthly Expenses</div>
                       <div className="font-display text-sm sm:text-base lg:text-lg xl:text-xl font-bold text-red-400 tracking-tight whitespace-nowrap overflow-hidden text-ellipsis" title={`-${formatMoney(financialStats.monthlyExpenses, currency)}`}>
                         -{formatMoney(financialStats.monthlyExpenses, currency)}
                       </div>
                     </div>
                   </div>
                </section>

                {/* Pending Invites */}
                {pendingInvites.length > 0 && (
                  <section className="space-y-4">
                    <h2 className="text-sm font-semibold tracking-wider uppercase text-foreground/80 flex items-center gap-2 pl-2">
                      <Mail className="h-4 w-4" /> Pending Invitations
                    </h2>
                    <div className="rounded-[24px] border border-primary/20 bg-primary/5 p-2 flex flex-col gap-2">
                      {pendingInvites.map((inv: any) => (
                        <div key={inv.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border border-white/10 rounded-[20px] bg-background/80 backdrop-blur-xl shadow-lg">
                          <div>
                            <h3 className="text-foreground font-medium text-lg">{inv.planners?.name}</h3>
                            <p className="text-sm text-muted-foreground mt-0.5">
                              You have been invited as a <span className="capitalize font-medium text-primary">{inv.role}</span>.
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <Button size="sm" className="glow-emerald px-6 rounded-xl" onClick={() => handleInviteAction(inv.id, 'accepted')}>Accept</Button>
                            <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive hover:bg-destructive/10 rounded-xl" onClick={() => handleInviteAction(inv.id, 'declined')}>Decline</Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

              </div>

              {/* Right Column: Security & Preferences */}
              <div className="col-span-1 lg:col-span-5 space-y-6 lg:space-y-8 min-w-0">
                
                {/* Security Section */}
                <section className="rounded-[32px] border border-white/10 bg-card shadow-xl overflow-hidden min-w-0">
                  <div className="p-6 md:p-8 border-b border-white/5">
                    <div className="flex items-center gap-2 mb-2">
                      <Shield className="h-5 w-5 text-indigo-400" />
                      <h2 className="text-lg font-semibold tracking-wide text-white">Security & Credentials</h2>
                    </div>
                    <p className="text-sm text-muted-foreground">Manage password, authentication methods, and security preferences.</p>
                  </div>
                  
                  <div className="p-2 space-y-1">
                    {/* Change Password row */}
                    <div 
                      onClick={() => setPasswordOpen(true)}
                      className="flex items-center justify-between p-4 rounded-2xl hover:bg-white/[0.04] transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center gap-4">
                        <div className="h-10 w-10 rounded-full bg-indigo-500/10 flex items-center justify-center text-indigo-400 group-hover:bg-indigo-500/20 transition-colors">
                          <Key className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="font-medium text-white group-hover:text-indigo-300 transition-colors">Change Password</div>
                          <div className="text-xs text-muted-foreground">Update your login security credentials</div>
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-white transition-colors" />
                    </div>

                    {/* 2FA Row */}
                    <div className="flex items-center justify-between p-4 rounded-2xl hover:bg-white/[0.02] transition-colors group">
                      <div className="flex items-center gap-4">
                        <div className="h-10 w-10 rounded-full bg-cyan-500/10 flex items-center justify-center text-cyan-400 group-hover:bg-cyan-500/20 transition-colors">
                          <Fingerprint className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="font-medium text-white">Two-Factor Auth</div>
                          <div className="text-xs text-muted-foreground">Add TOTP app verification</div>
                        </div>
                      </div>
                      <div className="px-2 py-0.5 rounded text-[10px] uppercase tracking-wider font-semibold bg-white/5 text-muted-foreground border border-white/10">Coming Soon</div>
                    </div>

                    {/* Session Security */}
                    <div className="flex items-center justify-between p-4 rounded-2xl hover:bg-white/[0.02] transition-colors group">
                      <div className="flex items-center gap-4">
                        <div className="h-10 w-10 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-400 group-hover:bg-emerald-500/20 transition-colors">
                          <Lock className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="font-medium text-white">Session Security</div>
                          <div className="text-xs text-muted-foreground">Active Web Session</div>
                        </div>
                      </div>
                      <span className="text-xs text-emerald-400 font-medium bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">Active</span>
                    </div>
                  </div>
                </section>

                {/* Preferences Link */}
                <section className="rounded-[32px] border border-white/10 bg-card shadow-xl p-6 md:p-8 min-w-0">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Settings className="h-5 w-5 text-zinc-400" />
                      <h2 className="text-lg font-semibold tracking-wide text-white">App Preferences</h2>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground mb-6">Customize default currency, UI theme mode, and notification sounds.</p>
                  <Link to="/app/preferences" className="w-full inline-flex items-center justify-between h-12 px-4 rounded-xl bg-white/[0.02] border border-white/10 hover:bg-white/5 text-sm font-medium text-white transition-colors">
                    Open Preferences <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </Link>
                </section>

              </div>
            </div>

            {/* Bottom Row: Activity Timeline & Admin Panel */}
            <div className={`grid grid-cols-1 ${profile?.email === 'hasanalijaffe@gmail.com' ? 'md:grid-cols-2' : ''} gap-6 lg:gap-8 min-w-0`}>
                
                {/* Recent Activity Log Vertical Timeline */}
                <section className="rounded-[32px] border border-white/10 bg-card shadow-xl p-6 md:p-8 min-w-0">
                  <div className="flex items-center gap-2 mb-6">
                    <History className="h-5 w-5 text-zinc-400" />
                    <h2 className="text-lg font-semibold tracking-wide text-white">Recent Activity Log</h2>
                  </div>
                  
                  <div className="relative border-l-2 border-white/10 ml-4 pl-6 space-y-6">
                    {activityTimeline.map((item) => {
                      const Icon = item.type === 'income' ? ArrowDownLeft : item.type === 'expense' ? ArrowUpRight : item.type === 'security' ? Smartphone : item.type === 'system' ? ShieldCheck : Activity;
                      return (
                        <div key={item.id} className="relative group transition-all">
                          {/* Node dot on vertical stem line */}
                          <div className={`absolute -left-[37px] top-1.5 h-6 w-6 rounded-full border flex items-center justify-center shadow-md transition-transform group-hover:scale-110 ${item.color}`}>
                            <Icon className="w-3.5 h-3.5" />
                          </div>

                          <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 group-hover:border-white/15 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-white tracking-wide truncate">{item.title}</span>
                                <span className="text-[10px] uppercase px-2 py-0.5 rounded-md bg-white/5 text-muted-foreground border border-white/10 shrink-0">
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
                  <section className="rounded-[32px] border border-emerald-500/30 bg-emerald-500/5 shadow-[0_0_20px_rgba(16,185,129,0.05)] p-6 md:p-8 flex flex-col min-w-0">
                    <div className="flex items-center justify-between mb-2">
                      <h2 className="text-lg font-semibold tracking-wide text-emerald-400">Admin Control Panel</h2>
                    </div>
                    <p className="text-sm text-emerald-500/70 mb-6 flex-1">
                      Manage system settings, review bug reports, and inspect contact inquiries.
                    </p>
                    <Link to="/app/admin" className="w-full inline-flex items-center justify-center h-12 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-medium mt-auto transition-colors">
                      Open Admin Panel
                    </Link>
                  </section>
                )}
            </div>

            {/* Mobile Actions */}
            <div className="sm:hidden flex flex-col gap-3 pt-6 border-t border-white/5 pb-8">
              <Button onClick={save} disabled={savingLoading} className="glow-emerald w-full h-12 rounded-xl font-medium">
                {savingLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Save Changes
              </Button>
              <Button variant="ghost" onClick={() => setSignOutOpen(true)} className="text-muted-foreground hover:text-white w-full h-12">
                <LogOut className="w-4 h-4 mr-2" /> Sign out
              </Button>
            </div>
            
            {/* Bug Report Floating Trigger */}
            <div className="fixed bottom-24 md:bottom-8 right-4 md:right-8 z-40">
              <Dialog open={bugOpen} onOpenChange={setBugOpen}>
                <DialogTrigger asChild>
                  <Button size="icon" className="h-14 w-14 rounded-full shadow-2xl glow-emerald bg-primary hover:bg-primary/90 text-primary-foreground border-2 border-background">
                    <Bug className="h-6 w-6" />
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md bg-[#0a1410] border-white/10 rounded-3xl">
                  <DialogHeader>
                    <DialogTitle className="text-xl tracking-tight">Report a Bug / Feedback</DialogTitle>
                  </DialogHeader>
                  <div className="flex flex-col gap-4 py-4">
                    <Textarea 
                      placeholder="What issue did you encounter or what feature would you like to see?" 
                      value={bugMsg} 
                      onChange={e => setBugMsg(e.target.value)} 
                      className="min-h-[120px] bg-black/50 border-white/10 rounded-xl resize-none text-sm" 
                    />
                    <p className="text-xs text-muted-foreground/80 bg-white/5 p-3 rounded-lg border border-white/5">
                      Diagnostics and app logs will be securely attached to your report.
                    </p>
                    <Button onClick={submitBug} disabled={bugLoading || !bugMsg} className="glow-emerald w-full h-12 rounded-xl font-medium">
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
        <DialogContent className="sm:max-w-md bg-[#0a1410] border-white/10 rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold tracking-tight text-white flex items-center gap-2">
              <Key className="w-5 h-5 text-indigo-400" /> Change Password
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Enter your new password below to update your login credentials.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-white/80">New Password</label>
              <Input 
                type="password" 
                placeholder="At least 6 characters" 
                value={newPassword} 
                onChange={e => setNewPassword(e.target.value)} 
                className="bg-black/40 border-white/10 h-11 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-white/80">Confirm New Password</label>
              <Input 
                type="password" 
                placeholder="Re-enter new password" 
                value={confirmPassword} 
                onChange={e => setConfirmPassword(e.target.value)} 
                className="bg-black/40 border-white/10 h-11 rounded-xl"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setPasswordOpen(false)} className="rounded-xl">Cancel</Button>
            <Button onClick={handleChangePassword} disabled={passwordLoading} className="glow-emerald bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl">
              {passwordLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : "Update Password"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Sign Out Confirmation Dialog */}
      <AlertDialog open={signOutOpen} onOpenChange={setSignOutOpen}>
        <AlertDialogContent className="bg-[#0a1410] border-white/10 rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">Are you sure you want to sign out?</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              You will be logged out of your session and returned to the login screen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl border-white/10">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={signOut} className="bg-destructive hover:bg-destructive/90 text-destructive-foreground rounded-xl">
              Sign out
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SidebarProvider>
  );
}
