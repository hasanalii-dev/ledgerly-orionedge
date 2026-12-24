import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useRef, useState } from "react";
import { LayoutGroup, motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { CURRENCIES } from "@/lib/format";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { Globe, Calendar, AlertTriangle, Check, SlidersHorizontal, LogOut, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { LIQUID_PILL_SPRING } from "@/components/ui/liquid-glass-pills";
import { setMobileDockSaveActions } from "@/lib/mobile-dock-override";
import { 
  WORKSPACE_TYPES, INDUSTRIES, PRIMARY_GOAL_OPTIONS, 
  WorkspaceType, getWorkspaceDefaults 
} from "@/lib/workspace-presets";

export const Route = createFileRoute("/_authenticated/app/preferences")({
  component: PreferencesPage,
});

const DATE_FORMATS = ["yyyy-MM-dd", "dd/MM/yyyy", "MM/dd/yyyy"];
const LOCALES = [
  { value: "en-US", label: "English (US)" },
  { value: "en-GB", label: "English (UK)" },
  { value: "de-DE", label: "German" },
  { value: "fr-FR", label: "French" },
  { value: "es-ES", label: "Spanish" },
];

function PreferencesPage() {
  const qc = useQueryClient();

  const { data: profile, refetch: refetchProfile } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      return { ...data, email: user.email };
    },
  });

  const { data: onboarding, refetch: refetchOnboarding } = useQuery({
    queryKey: ["user_onboarding_pref"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      return (await (supabase as any).from("user_onboarding").select("*").eq("id", user.id).maybeSingle()).data;
    },
  });

  const [currency, setCurrency] = useState("USD");
  const [dateFormat, setDateFormat] = useState("yyyy-MM-dd");
  const [locale, setLocale] = useState("en-US");
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Personalization settings
  const [workspaceType, setWorkspaceType] = useState<WorkspaceType>("personal");
  const [businessName, setBusinessName] = useState("");
  const [industry, setIndustry] = useState("Marketing Agency");
  const [currentWorkflow, setCurrentWorkflow] = useState("sheets");
  const [primaryGoals, setPrimaryGoals] = useState<string[]>(["budget_better"]);

  useEffect(() => { 
    if (profile) { 
      setCurrency(profile.default_currency ?? "USD"); 
      setDateFormat(profile.date_format ?? "yyyy-MM-dd");
      setLocale((profile as any)?.locale ?? "en-US");
    } 
  }, [profile]);

  useEffect(() => {
    if (onboarding) {
      if ((onboarding as any).workspace_type) setWorkspaceType((onboarding as any).workspace_type as WorkspaceType);
      if ((onboarding as any).business_name || (onboarding as any).company_name) setBusinessName((onboarding as any).business_name || (onboarding as any).company_name || "");
      if ((onboarding as any).industry) setIndustry((onboarding as any).industry);
      if ((onboarding as any).current_workflow) setCurrentWorkflow((onboarding as any).current_workflow);
      if (Array.isArray((onboarding as any).primary_goals)) setPrimaryGoals((onboarding as any).primary_goals);
    }
  }, [onboarding]);

  const initialCurrency = profile?.default_currency ?? "USD";
  const initialDateFormat = profile?.date_format ?? "yyyy-MM-dd";
  const initialLocale = (profile as any)?.locale ?? "en-US";
  const initialWorkspaceType: WorkspaceType = ((onboarding as any)?.workspace_type as WorkspaceType) ?? "personal";
  const initialBusinessName = (onboarding as any)?.business_name || (onboarding as any)?.company_name || "";
  const initialIndustry = (onboarding as any)?.industry ?? "Marketing Agency";
  const initialGoals: string[] = Array.isArray((onboarding as any)?.primary_goals) ? (onboarding as any).primary_goals : ["budget_better"];

  const goalsDirty =
    primaryGoals.length !== initialGoals.length ||
    primaryGoals.some((g) => !initialGoals.includes(g));

  const selectedWorkspaceObj = WORKSPACE_TYPES.find(w => w.id === workspaceType) || WORKSPACE_TYPES[0];
  const isBusinessOrAgency = selectedWorkspaceObj.isBusiness;

  const hasUnsavedChanges =
    Boolean(profile) &&
    (currency !== initialCurrency ||
      dateFormat !== initialDateFormat ||
      locale !== initialLocale ||
      workspaceType !== initialWorkspaceType ||
      (isBusinessOrAgency && (businessName !== initialBusinessName || industry !== initialIndustry)) ||
      goalsDirty);

  const toggleGoal = (goalId: string) => {
    if (primaryGoals.includes(goalId)) {
      setPrimaryGoals(primaryGoals.filter(g => g !== goalId));
    } else {
      setPrimaryGoals([...primaryGoals, goalId]);
    }
  };

  async function save() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setSaving(true);
    try {
      // 1. Save profile display preferences
      const { error: profileErr } = await (supabase.from("profiles") as any).upsert({ 
        id: user.id,
        default_currency: currency,
        date_format: dateFormat,
        locale: locale
      });
      if (profileErr) return toast.error(profileErr.message);

      // 2. Save user_onboarding settings
      const onboardingPayload: any = {
        id: user.id,
        workspace_type: workspaceType,
        business_name: isBusinessOrAgency ? businessName : undefined,
        industry: isBusinessOrAgency ? industry : undefined,
        current_workflow: currentWorkflow,
        primary_goals: primaryGoals,
        purpose: isBusinessOrAgency ? "business" : "personal",
      };

      const { error: onboardingErr } = await (supabase as any).from("user_onboarding").upsert(onboardingPayload);
      if (onboardingErr && (onboardingErr.message?.includes("column") || onboardingErr.code === "PGRST204")) {
        await (supabase as any).from("user_onboarding").upsert({
          id: user.id,
          purpose: isBusinessOrAgency ? "business" : "personal",
        });
      }

      // 3. Update active planner custom config
      const activePlannerId = profile?.last_planner_id;
      if (activePlannerId) {
        const defaults = getWorkspaceDefaults(workspaceType);
        const plannerPayload: any = {
          workspace_type: workspaceType,
          industry: isBusinessOrAgency ? industry : undefined,
          custom_config: {
            hideModules: defaults.hideModules,
            primaryMetrics: defaults.primaryMetrics,
            clientTerm: defaults.clientTerm,
            primaryGoals,
            currentWorkflow,
          }
        };
        await supabase.from("planners").update(plannerPayload).eq("id", activePlannerId);
      }

      toast.success("Preferences & Workspace settings updated");
      await qc.invalidateQueries({ queryKey: ["profile"] });
      await qc.invalidateQueries({ queryKey: ["user_onboarding_pref"] });
      await qc.invalidateQueries({ queryKey: ["planners"] });
      refetchProfile();
      refetchOnboarding();
    } finally {
      setSaving(false);
    }
  }

  function handleDiscardChanges() {
    setCurrency(initialCurrency);
    setDateFormat(initialDateFormat);
    setLocale(initialLocale);
    setWorkspaceType(initialWorkspaceType);
    setBusinessName(initialBusinessName);
    setIndustry(initialIndustry);
    setPrimaryGoals(initialGoals);
    toast.info("Reverted unsaved preferences");
  }

  const saveRef = useRef(save);
  saveRef.current = save;
  const discardRef = useRef(handleDiscardChanges);
  discardRef.current = handleDiscardChanges;

  useEffect(() => {
    if (!hasUnsavedChanges) {
      setMobileDockSaveActions(null);
      return;
    }
    setMobileDockSaveActions({
      hasChanges: true,
      saving,
      label: "Preferences edited",
      onSave: () => saveRef.current(),
      onDiscard: () => discardRef.current(),
    });
  }, [hasUnsavedChanges, saving]);

  useEffect(() => () => setMobileDockSaveActions(null), []);

  async function signOut() {
    await supabase.auth.signOut();
    window.location.href = "/auth";
  }

  async function confirmDeleteAccount() {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase.from("profiles").delete().eq("id", user.id);
      await supabase.auth.signOut();
      window.location.href = "/";
    }
  }

  return (
    <SidebarProvider defaultOpen>
      <div className="min-h-screen flex w-full bg-background pb-[85px] md:pb-0 font-['Questrial',_sans-serif]">
        <div className="hidden md:flex">
          <AppSidebar />
        </div>
        <SidebarInset className="flex-1">
          <header className="hidden md:flex sticky top-0 z-20 h-14 items-center justify-between px-6 border-b border-white/[0.06] bg-background/80 backdrop-blur-xl">
            <div className="flex items-center gap-3">
              <SidebarTrigger />
              <span className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-sm text-white">Application & Workspace Preferences</span>
              {hasUnsavedChanges && (
                <span className="liquid-glass px-2.5 py-0.5 rounded-full text-[11px] font-medium text-[#3DDC97]">
                  Unsaved changes
                </span>
              )}
            </div>
            <Button onClick={save} disabled={saving} className="press bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black px-5 h-9 rounded-full font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-xs">
              {saving ? "Saving..." : "Save Settings"}
            </Button>
          </header>

          {/* Mobile Top Bar */}
          <header className="md:hidden sticky top-0 z-20 h-14 flex items-center justify-between px-4 border-b border-white/[0.06] bg-background/90 backdrop-blur-xl">
            <div className="flex items-center gap-2">
              <span className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-base text-white">Preferences</span>
              {hasUnsavedChanges && (
                <span className="liquid-glass px-2 py-0.5 rounded-full text-[10px] font-medium text-[#3DDC97]">
                  Edited
                </span>
              )}
            </div>
            <Button onClick={save} disabled={saving} size="sm" className="press bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-xs h-8 px-4 rounded-full">
              {saving ? "Saving..." : "Save"}
            </Button>
          </header>

          <main className="tab-stagger p-4 md:p-8 max-w-4xl mx-auto w-full space-y-8">
            <div>
              <h1 className="font-['Samsung_Sharp_Sans',_sans-serif] text-2xl md:text-3xl font-bold text-white flex items-center gap-2.5">
                <span className="liquid-glass h-9 w-9 rounded-2xl inline-flex items-center justify-center shrink-0">
                  <SlidersHorizontal className="h-4.5 w-4.5 text-[#3DDC97]" />
                </span>
                Application Preferences
              </h1>
              <p className="text-muted-foreground text-xs md:text-sm mt-1">Manage global app settings, regional formats, and workspace personalization presets.</p>
            </div>

            {/* Regional & Formatting */}
            <section className="space-y-4">
              <h2 className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold tracking-wider uppercase text-white/80 flex items-center gap-2">
                <span className="liquid-glass h-7 w-7 rounded-xl inline-flex items-center justify-center shrink-0">
                  <Globe className="h-3.5 w-3.5 text-[#3DDC97]" />
                </span>
                Regional & Display
              </h2>
              <div className="rounded-[26px] border border-white/10 bg-[#0c100e] p-5 md:p-6 space-y-5 shadow-xl">
                <div className="grid md:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white/70 mb-1.5 block px-1">Default Currency</label>
                    <Select value={currency} onValueChange={setCurrency}>
                      <SelectTrigger className="rounded-full bg-white/[0.04] border-white/10 text-white h-10 px-4 text-xs focus:ring-[#3DDC97]/40"><SelectValue /></SelectTrigger>
                      <SelectContent className="liquid-glass-dropdown border-white/10 text-white !rounded-[22px] p-1.5 max-h-56">
                        {CURRENCIES.map((c) => <SelectItem key={c} value={c} className="rounded-xl text-xs">{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white/70 mb-1.5 flex items-center gap-1.5 px-1">
                      <Calendar className="h-3.5 w-3.5 text-[#3DDC97]" /> Date Format
                    </label>
                    <Select value={dateFormat} onValueChange={setDateFormat}>
                      <SelectTrigger className="rounded-full bg-white/[0.04] border-white/10 text-white h-10 px-4 text-xs focus:ring-[#3DDC97]/40"><SelectValue /></SelectTrigger>
                      <SelectContent className="liquid-glass-dropdown border-white/10 text-white !rounded-[22px] p-1.5">
                        {DATE_FORMATS.map((c) => <SelectItem key={c} value={c} className="rounded-xl text-xs">{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white/70 mb-1.5 block px-1">Locale</label>
                    <Select value={locale} onValueChange={setLocale}>
                      <SelectTrigger className="rounded-full bg-white/[0.04] border-white/10 text-white h-10 px-4 text-xs focus:ring-[#3DDC97]/40"><SelectValue /></SelectTrigger>
                      <SelectContent className="liquid-glass-dropdown border-white/10 text-white !rounded-[22px] p-1.5">
                        {LOCALES.map((c) => <SelectItem key={c.value} value={c.value} className="rounded-xl text-xs">{c.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </section>

            {/* Workspace Personalization Settings */}
            <section className="space-y-4">
              <h2 className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold tracking-wider uppercase text-white/80 flex items-center gap-2">
                <span className="liquid-glass h-7 w-7 rounded-xl inline-flex items-center justify-center shrink-0">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#3DDC97]" />
                </span>
                Workspace Personalization Presets
              </h2>
              <div className="rounded-[26px] border border-white/10 bg-[#0c100e] p-5 md:p-6 space-y-6 shadow-xl">
                
                {/* Workspace Use Case — Sliding Liquid Glass Pill Bar */}
                <div>
                  <label className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white mb-2.5 block px-1">Primary Workspace Use Case</label>
                  <LayoutGroup id="pref-workspace-type">
                    <div className="liquid-glass-dark p-1.5 rounded-[22px] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 relative">
                      {WORKSPACE_TYPES.map((type) => {
                        const isSelected = workspaceType === type.id;
                        return (
                          <button
                            key={type.id}
                            type="button"
                            onClick={() => setWorkspaceType(type.id)}
                            className={`press relative px-3.5 py-2.5 rounded-[16px] text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                              isSelected ? "text-[#3DDC97]" : "text-white/65 hover:text-white"
                            }`}
                          >
                            {isSelected && (
                              <motion.span
                                layoutId="prefWorkspaceTypePill"
                                transition={LIQUID_PILL_SPRING}
                                className="liquid-glass absolute inset-0 rounded-[16px] pointer-events-none z-0"
                              />
                            )}
                            <span className="relative z-10 font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-xs truncate">
                              {type.title}
                            </span>
                            {isSelected && <Check className="relative z-10 h-3.5 w-3.5 text-[#3DDC97] shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </LayoutGroup>
                </div>

                {/* Industry & Business (if applicable) */}
                {isBusinessOrAgency && (
                  <div className="grid md:grid-cols-2 gap-4 pt-4 border-t border-white/[0.07]">
                    <div>
                      <label className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white/80 mb-1.5 block px-1">Business / Organization Name</label>
                      <Input 
                        value={businessName} 
                        onChange={e => setBusinessName(e.target.value)} 
                        className="rounded-full bg-white/[0.04] border-white/10 text-white h-10 px-4 text-xs focus-visible:ring-[#3DDC97]/40"
                        placeholder="e.g. Acme Studio"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white/80 mb-1.5 block px-1">Industry</label>
                      <Select value={industry} onValueChange={setIndustry}>
                        <SelectTrigger className="rounded-full bg-white/[0.04] border-white/10 text-white h-10 px-4 text-xs focus:ring-[#3DDC97]/40"><SelectValue /></SelectTrigger>
                        <SelectContent className="liquid-glass-dropdown border-white/10 text-white !rounded-[22px] p-1.5 max-h-56">
                          {INDUSTRIES.map((ind) => <SelectItem key={ind} value={ind} className="rounded-xl text-xs">{ind}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}

                {/* Primary Goals */}
                <div className="pt-4 border-t border-white/[0.07]">
                  <label className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white mb-2.5 block px-1">Primary Financial Goals</label>
                  <div className="flex flex-wrap gap-2">
                    {PRIMARY_GOAL_OPTIONS.map(goal => {
                      const isSelected = primaryGoals.includes(goal.id);
                      return (
                        <button
                          key={goal.id}
                          type="button"
                          onClick={() => toggleGoal(goal.id)}
                          className={`press px-3.5 py-1.5 rounded-full text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                            isSelected
                              ? "liquid-glass text-[#3DDC97]"
                              : "bg-white/[0.03] border border-white/10 text-white/65 hover:text-white hover:border-white/25"
                          }`}
                        >
                          {isSelected && <Check className="h-3 w-3 text-[#3DDC97]" />}
                          {goal.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

              </div>
            </section>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/[0.07]">
              <Button variant="ghost" onClick={() => setSignOutOpen(true)} className="liquid-glass press text-rose-400 hover:text-rose-300 font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-xs h-10 px-4 rounded-full gap-2 border-0 bg-transparent hover:bg-transparent">
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </Button>
              <Button onClick={save} disabled={saving} className="press bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black px-7 h-10 rounded-full font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-xs">
                {saving ? "Saving..." : "Save All Preferences"}
              </Button>
            </div>

            {/* Danger Zone */}
            <section className="space-y-4 pt-4">
              <h2 className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold tracking-wider uppercase text-rose-400 flex items-center gap-2">
                <span className="liquid-glass h-7 w-7 rounded-xl inline-flex items-center justify-center shrink-0">
                  <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
                </span>
                Danger Zone
              </h2>
              <div className="rounded-[26px] border border-rose-500/20 bg-[#0c100e] p-5 md:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-xl">
                <div>
                  <h3 className="text-white font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-sm">Delete Account</h3>
                  <p className="text-xs text-white/60 mt-1">Permanently remove your account and all associated data. This action cannot be reversed.</p>
                </div>
                <Button variant="destructive" onClick={() => setDeleteOpen(true)} className="press bg-rose-500 hover:bg-rose-600 text-white rounded-full text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold h-10 px-5 shrink-0">
                  Delete Account
                </Button>
              </div>
            </section>
          </main>
        </SidebarInset>
        <MobileBottomNav />
      </div>

      {/* Sign Out Dialog */}
      <AlertDialog open={signOutOpen} onOpenChange={setSignOutOpen}>
        <AlertDialogContent className="liquid-glass-dropdown border-white/10 text-white !rounded-[26px] font-['Questrial',_sans-serif] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-lg flex items-center gap-2.5">
              <span className="liquid-glass h-8 w-8 rounded-xl inline-flex items-center justify-center shrink-0">
                <LogOut className="h-4 w-4 text-rose-400" />
              </span>
              Sign out of Capient?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-white/65 text-xs">
              You will be redirected back to the login screen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-2">
            <AlertDialogCancel className="liquid-glass press border-0 bg-transparent hover:bg-transparent text-white rounded-full px-4 h-9 text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={signOut} className="press bg-rose-500 hover:bg-rose-600 text-white rounded-full px-5 h-9 text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold">Sign out</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Account Confirmation Dialog */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent className="liquid-glass-dropdown border-white/10 text-white !rounded-[26px] font-['Questrial',_sans-serif] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-lg flex items-center gap-2.5">
              <span className="liquid-glass h-8 w-8 rounded-xl inline-flex items-center justify-center shrink-0">
                <Trash2 className="h-4 w-4 text-rose-400" />
              </span>
              Delete your account?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-white/65 text-xs leading-relaxed">
              Are you absolutely sure? This action cannot be undone and will permanently delete all your planners and transactions.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-2">
            <AlertDialogCancel className="liquid-glass press border-0 bg-transparent hover:bg-transparent text-white rounded-full px-4 h-9 text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteAccount} className="press bg-rose-500 hover:bg-rose-600 text-white rounded-full px-5 h-9 text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold">
              Delete Forever
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SidebarProvider>
  );
}
