import { Link, useParams, useRouterState, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { CommandDialog, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/command";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  Plus, Settings, LogOut, ChevronDown, LayoutDashboard, TrendingUp, TrendingDown, LineChart, 
  Wallet, Users, FolderKanban, FileText, CandlestickChart, Target, ArrowLeftRight, ArrowUpRight, FileBarChart, 
  PieChart, Calendar, CalendarCheck, Activity, StickyNote, Files, Copy, Trash2, User, Book, UserPlus, Search, Calculator, SlidersHorizontal, Check, Scale,
  Building, Briefcase, Rocket, Video, GraduationCap, Store, Landmark, Palette, Code, Plane, Camera, Gamepad, Utensils, Music, Laptop, History, Loader2
} from "lucide-react";
import { InviteDialog } from "./invite-dialog";
import { LumenOrbIcon } from "./lumen-chatbot";
import { WORKSPACE_TYPES, WorkspaceType, getWorkspaceDefaults, getCategoryPresets, getWorkspaceNavigation } from "@/lib/workspace-presets";
import { toast } from "sonner";
import { sounds } from "@/lib/sounds";

const ICON_MAP: Record<string, React.ElementType> = {
  Building, Briefcase, Rocket, Video, GraduationCap, Book,
  Store, Landmark, Palette, Code, Plane, Camera, Gamepad, Utensils, Music, Laptop
};

const PRESET_ICONS = [
  { name: "Finance", id: "Building" },
  { name: "Agency", id: "Briefcase" },
  { name: "Startup", id: "Rocket" },
  { name: "Creator", id: "Video" },
  { name: "Student", id: "GraduationCap" },
  { name: "Retail", id: "Store" },
  { name: "Institution", id: "Landmark" },
  { name: "Design", id: "Palette" },
  { name: "Software", id: "Code" },
  { name: "Travel", id: "Plane" },
  { name: "Photography", id: "Camera" },
  { name: "Gaming", id: "Gamepad" },
  { name: "Food & Bev", id: "Utensils" },
  { name: "Music", id: "Music" },
  { name: "Tech", id: "Laptop" },
];

type Planner = { 
  id: string; 
  name: string; 
  emoji: string | null; 
  is_default: boolean;
  workspace_type: WorkspaceType | null;
  custom_config: any;
};

interface AppSidebarProps {
  currentPlannerId?: string;
}

export function AppSidebar({ currentPlannerId }: AppSidebarProps = {}) {
  const routeParams = useParams({ strict: false }) as { plannerId?: string };
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  
  const pathMatch = pathname.match(/\/app\/p\/([^\/]+)/);
  const pathPlannerId = pathMatch ? pathMatch[1] : undefined;

  const plannerId = currentPlannerId || routeParams?.plannerId || pathPlannerId;
  const { state, isMobile, setOpenMobile } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;
  const navigate = useNavigate();
  const qc = useQueryClient();

  useEffect(() => {
    if (isMobile) {
      setOpenMobile(false);
    }
  }, [pathname, isMobile, setOpenMobile]);

  const { data: planners = [] } = useQuery({
    queryKey: ["planners"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("planners")
        .select("*")
        .order("created_at", { ascending: true });

      if (error) {
        console.error("Planners fetch error:", error);
        return [];
      }
      const localConfigs = JSON.parse(localStorage.getItem("capient_planner_configs") || "{}");
      return (data || []).map(p => {
        const type = p.workspace_type || localConfigs[p.id]?.workspace_type || "personal";
        if (!p.workspace_type && type) {
          supabase.from("planners").update({ workspace_type: type }).eq("id", p.id).then();
        }
        return {
          ...p,
          workspace_type: type,
          custom_config: p.custom_config || localConfigs[p.id]?.custom_config || {}
        };
      }) as Planner[];
    },
  });

  const { data: routePlanner } = useQuery({
    queryKey: ["route_planner", plannerId],
    queryFn: async () => {
      if (!plannerId) return null;
      const { data } = await supabase
        .from("planners")
        .select("*")
        .eq("id", plannerId)
        .maybeSingle();
      if (!data) return null;
      const localConfigs = JSON.parse(localStorage.getItem("capient_planner_configs") || "{}");
      const type = data.workspace_type || localConfigs[data.id]?.workspace_type || "personal";
      if (!data.workspace_type && type) {
        supabase.from("planners").update({ workspace_type: type }).eq("id", data.id).then();
      }
      return {
        ...data,
        workspace_type: type,
        custom_config: data.custom_config || localConfigs[data.id]?.custom_config || {}
      } as Planner;
    },
    enabled: !!plannerId,
  });

  const active = planners.find((p) => p.id === plannerId) || routePlanner || planners[0];

  const { data: profile } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      return { ...data, email: user.email };
    },
  });

  const [dialogOpen, setDialogOpen] = useState<null | "new" | "rename" | "settings" | "invite">(null);
  const [contextPlanner, setContextPlanner] = useState<{ planner: any; x: number; y: number } | null>(null);
  const [plannerToDelete, setPlannerToDelete] = useState<any | null>(null);
  const [isDeletingPlanner, setIsDeletingPlanner] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const plannerContextRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setCurrentUserId(data.user?.id ?? null));
  }, []);

  useEffect(() => {
    if (!contextPlanner) return;
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if (plannerContextRef.current && !plannerContextRef.current.contains(e.target as Node)) {
        setContextPlanner(null);
      }
    };
    const onGlobalContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest("[data-planner-context-item]") && !plannerContextRef.current?.contains(target)) {
        setContextPlanner(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setContextPlanner(null);
    };
    const close = () => setContextPlanner(null);
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("contextmenu", onGlobalContextMenu, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("contextmenu", onGlobalContextMenu, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
    };
  }, [contextPlanner]);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [plannerMenuOpen, setPlannerMenuOpen] = useState(false);
  const [name, setName] = useState("");
  const [iconUrl, setIconUrl] = useState("");
  const [newWorkspaceType, setNewWorkspaceType] = useState<WorkspaceType>("personal");
  const [editWorkspaceType, setEditWorkspaceType] = useState<WorkspaceType>("personal");

  useEffect(() => { 
    if ((dialogOpen === "rename" || dialogOpen === "settings") && active) { 
      setName(active.name); 
      setEditWorkspaceType((active.workspace_type as WorkspaceType) || "personal");
      setIconUrl(active.custom_config?.iconUrl || "");
    } 
    if (dialogOpen === "new") { 
      setName(""); 
      setNewWorkspaceType("personal"); 
      setIconUrl("");
    } 
  }, [dialogOpen, active]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  async function createPlanner() {
    if (!name.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const defaults = getWorkspaceDefaults(newWorkspaceType);
    const categoryPresets = getCategoryPresets(newWorkspaceType);

    const { data, error } = await supabase.from("planners").insert({ 
      user_id: user.id, 
      name: name.trim()
    }).select("id").single();

    if (error) return toast.error(error.message);

    if (data?.id) {
      const localConfigs = JSON.parse(localStorage.getItem("capient_planner_configs") || "{}");
      localConfigs[data.id] = {
        workspace_type: newWorkspaceType,
        custom_config: {
          hideModules: defaults.hideModules,
          primaryMetrics: defaults.primaryMetrics,
          clientTerm: defaults.clientTerm,
          iconUrl: iconUrl.trim(),
        }
      };
      localStorage.setItem("capient_planner_configs", JSON.stringify(localConfigs));
      
      await supabase.from("planners").update({
        workspace_type: newWorkspaceType,
        custom_config: localConfigs[data.id].custom_config
      }).eq("id", data.id);
    }

    if (data?.id && categoryPresets.length > 0) {
      const categoriesToInsert = categoryPresets.map(cat => ({
        planner_id: data.id,
        name: cat.name,
        color: cat.color,
        category_type: cat.type,
      }));
      await supabase.from("expense_categories").insert(categoriesToInsert as any);
    }

    toast.success("Planner initialized");
    qc.invalidateQueries({ queryKey: ["planners"] });
    setDialogOpen(null);
    if (data?.id) {
      try {
        localStorage.setItem("capient_fresh_planner_intro", JSON.stringify({ id: data.id, ts: Date.now() }));
      } catch {
        // ignore storage errors
      }
      navigate({ to: `/app/p/${data.id}/dashboard`, params: { plannerId: data.id } });
    }
  }

  async function updatePlannerSettings() {
    if (!active) return;
    const defaults = getWorkspaceDefaults(editWorkspaceType);
    const updatedCustomConfig = {
      ...(active.custom_config || {}),
      iconUrl: iconUrl.trim(),
      clientTerm: defaults.clientTerm,
      primaryMetrics: defaults.primaryMetrics,
      hideModules: defaults.hideModules,
    };

    const localConfigs = JSON.parse(localStorage.getItem("capient_planner_configs") || "{}");
    localConfigs[active.id] = {
      workspace_type: editWorkspaceType,
      custom_config: updatedCustomConfig,
    };
    localStorage.setItem("capient_planner_configs", JSON.stringify(localConfigs));

    const { error } = await supabase.from("planners").update({
      name: name.trim() || active.name,
      workspace_type: editWorkspaceType,
      custom_config: updatedCustomConfig,
    }).eq("id", active.id);

    if (error) return toast.error(error.message);
    toast.success("Planner settings updated");
    qc.invalidateQueries({ queryKey: ["planners"] });
    qc.invalidateQueries({ queryKey: ["route_planner", active.id] });
    setDialogOpen(null);
  }

  async function duplicatePlanner(target = active) {
    if (!target) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data: newP, error } = await supabase.from("planners").insert({
      user_id: user.id,
      name: `${target.name} (Copy)`,
      workspace_type: target.workspace_type || "personal",
      custom_config: target.custom_config || {},
    }).select("id").single();
    if (error || !newP) return toast.error("Could not duplicate planner");

    toast.success("Planner duplicated");
    qc.invalidateQueries({ queryKey: ["planners"] });
    try {
      localStorage.setItem("capient_fresh_planner_intro", JSON.stringify({ id: newP.id, ts: Date.now() }));
    } catch {
      // ignore storage errors
    }
    navigate({ to: `/app/p/${newP.id}/dashboard`, params: { plannerId: newP.id } });
  }

  async function handleSwitchPlanner(targetPlannerId: string) {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase.from("profiles").update({ last_planner_id: targetPlannerId }).eq("id", user.id);
      await qc.invalidateQueries({ queryKey: ["profile"] });
    }
    
    navigate({
      to: `/app/p/${targetPlannerId}/dashboard`,
      params: { plannerId: targetPlannerId }
    });
  }

  function deletePlanner(target = active) {
    if (!target) return;
    if (planners.length <= 1) {
      toast.error("You cannot delete your only planner");
      return;
    }
    setPlannerToDelete(target);
  }

  async function confirmDeletePlanner() {
    if (!plannerToDelete) return;
    setIsDeletingPlanner(true);
    try {
      const next = planners.find((p) => p.id !== plannerToDelete.id);
      const wasActive = plannerToDelete.id === active?.id;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const isOwner = plannerToDelete.user_id === user.id;

      // Clear/switch last_planner_id first in case of FK constraint or active shared planner removal
      if (wasActive) {
        await supabase
          .from("profiles")
          .update({ last_planner_id: next?.id ?? null })
          .eq("id", user.id);
      }

      if (!isOwner) {
        // Not the owner -> remove collaborator access so user no longer has access & it disappears from sidebar
        const { error: collabErr } = await (supabase as any)
          .from("planner_collaborators")
          .delete()
          .eq("planner_id", plannerToDelete.id)
          .eq("user_id", user.id);

        if (collabErr) {
          toast.error(collabErr.message);
          return;
        }

        if (user.email) {
          await (supabase as any)
            .from("planner_invites")
            .delete()
            .eq("planner_id", plannerToDelete.id)
            .ilike("invitee_email", user.email)
            .then(() => {});
        }

        toast.success("Removed access to shared planner");
        setPlannerToDelete(null);
        await qc.invalidateQueries({ queryKey: ["planners"] });
        await qc.invalidateQueries({ queryKey: ["route_planner"] });
        if (wasActive && next) {
          navigate({ to: `/app/p/${next.id}/dashboard`, params: { plannerId: next.id } });
        } else if (wasActive) {
          navigate({ to: "/app" });
        }
        return;
      }

      const { data: deletedRows, error } = await supabase
        .from("planners")
        .delete()
        .eq("id", plannerToDelete.id)
        .select("id");

      if (error) {
        toast.error(error.message);
        return;
      }

      if (!deletedRows || deletedRows.length === 0) {
        toast.error("Could not delete this planner.");
        setPlannerToDelete(null);
        return;
      }

      toast.success("Planner deleted");
      setPlannerToDelete(null);
      await qc.invalidateQueries({ queryKey: ["planners"] });
      if (wasActive && next) {
        navigate({ to: `/app/p/${next.id}/dashboard`, params: { plannerId: next.id } });
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to update planner access");
    } finally {
      setIsDeletingPlanner(false);
    }
  }

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    window.location.href = "/auth";
  }

  const activeType = (active?.workspace_type as WorkspaceType) || "personal";
  const navConfig = getWorkspaceNavigation(activeType);

  const iconMap: Record<string, any> = {
    dashboard: LayoutDashboard,
    income: TrendingUp,
    expenses: TrendingDown,
    cashflow: LineChart,
    accounts: Wallet,
    clients: Users,
    projects: FolderKanban,
    invoices: FileText,
    investments: CandlestickChart,
    vault: Files,
    goals: Target,
    budget: ArrowLeftRight,
    reports: FileBarChart,
    charts: PieChart,
    monthly: Calendar,
    calendar: CalendarCheck,
    calculator: Calculator,
    loans: Landmark,
    timeline: Activity,
    notes: StickyNote,
    taxes: Scale,
    lumen: LumenOrbIcon,
  };

  const items = plannerId
    ? navConfig.workspace.map(item => ({
        title: item.title,
        to: `/app/p/${plannerId}/${item.routeKey}`,
        icon: iconMap[item.routeKey] || LayoutDashboard,
      }))
    : [];

  const items2 = plannerId
    ? navConfig.insights.map(item => ({
        title: item.title,
        to: `/app/p/${plannerId}/${item.routeKey}`,
        icon: iconMap[item.routeKey] || Activity,
      }))
    : [];

  return (
    <Sidebar collapsible="icon" className="border-r border-white/[0.08] bg-[#0c0f10]/95 backdrop-blur-3xl overflow-hidden font-['Questrial',_sans-serif]">
      <SidebarHeader className={`py-4 z-10 relative ${collapsed ? 'px-0' : 'px-4'}`}>
        {!collapsed && (
          <div className="flex items-center gap-1.5 mb-5 pl-1">
            <div className="w-2.5 h-2.5 rounded-full bg-[#FF5F56]/80 hover:bg-[#FF5F56] shadow-[inset_0_1px_1px_rgba(0,0,0,0.3)] transition-all cursor-default" />
            <div className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E]/80 hover:bg-[#FFBD2E] shadow-[inset_0_1px_1px_rgba(0,0,0,0.3)] transition-all cursor-default" />
            <div className="w-2.5 h-2.5 rounded-full bg-[#27C93F]/80 hover:bg-[#27C93F] shadow-[inset_0_1px_1px_rgba(0,0,0,0.3)] transition-all cursor-default" />
          </div>
        )}

        {!collapsed ? (
          <DropdownMenu open={plannerMenuOpen} onOpenChange={setPlannerMenuOpen}>
            <DropdownMenuTrigger asChild>
              <div
                role="button"
                tabIndex={0}
                className="press flex items-center gap-3 w-full text-left group hover:opacity-90 transition-opacity cursor-pointer outline-none"
              >
                <div className="liquid-glass press flex h-10 w-10 shrink-0 items-center justify-center rounded-xl relative overflow-hidden">
                  <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(61,220,151,0.18),transparent_72%)]" />
                  <img src="/side-bar-logo.png" alt="Capient Logo" className="h-5 w-auto object-contain relative z-10" />
                  <div className="absolute inset-0 bg-primary/20 blur-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                </div>
                <div className="flex flex-col flex-1 overflow-hidden">
                  <div className="flex items-baseline mb-0.5">
                    {plannerId ? (
                      <Link
                        to="/app/p/$plannerId/changelog"
                        params={{ plannerId }}
                        preload="intent"
                        onPointerDown={(e) => e.stopPropagation()}
                        onMouseDown={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          setPlannerMenuOpen(false);
                        }}
                        className="inline-flex items-baseline rounded-md group/changelog transition-opacity"
                        title="Open Changelog"
                      >
                        <span className="text-[10px] font-semibold text-muted-foreground group-hover/changelog:text-white tracking-wider uppercase transition-colors">Capient</span>
                        <span className="text-[8.5px] font-mono text-muted-foreground/60 group-hover/changelog:text-[#3DDC97] tracking-normal ml-1 transition-colors">v0.35</span>
                      </Link>
                    ) : (
                      <>
                        <span className="text-[10px] font-semibold text-muted-foreground tracking-wider uppercase">Capient</span>
                        <span className="text-[8.5px] font-mono text-muted-foreground/60 tracking-normal ml-1">v0.35</span>
                      </>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-sm text-foreground truncate">{active?.name ?? "Planner"}</span>
                    <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                  </div>
                </div>
              </div>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="liquid-glass-dropdown w-64 !rounded-[24px] p-1.5 font-['Questrial',_sans-serif] relative !overflow-hidden" align="start">
              <DropdownMenuLabel className="text-[11px] text-muted-foreground uppercase tracking-widest font-semibold px-2 py-1.5">Planners ({planners.length})</DropdownMenuLabel>
              {planners.map((p) => {
                const isActive = p.id === active?.id;
                const iconVal = p.custom_config?.iconUrl;
                const isUrl = iconVal && (iconVal.startsWith("http") || iconVal.startsWith("data:"));
                const IconComp = iconVal && !isUrl && ICON_MAP[iconVal] ? ICON_MAP[iconVal] : Book;

                return (
                  <DropdownMenuItem key={p.id} className={`rounded-lg cursor-pointer my-0.5 ${isActive ? "bg-white/10" : ""}`} onClick={() => handleSwitchPlanner(p.id)}>
                    {isUrl ? (
                      <img
                        src={iconVal}
                        className="h-4 w-4 mr-2 rounded-sm object-cover"
                        alt="icon"
                        onError={(e) => {
                          (e.currentTarget as HTMLElement).style.display = "none";
                        }}
                      />
                    ) : (
                      <IconComp className={`h-4 w-4 mr-2 ${isActive ? "text-[#3DDC97]" : "text-muted-foreground"}`} />
                    )}
                    <span className={`text-[13px] ${isActive ? "text-white font-semibold" : "text-muted-foreground"}`}>{p.name}</span>
                    {isActive && <Check className="ml-auto h-4 w-4 text-[#3DDC97]" />}
                  </DropdownMenuItem>
                );
              })}
              <DropdownMenuSeparator className="bg-white/5 my-1" />
              {active && (
                <DropdownMenuItem className="rounded-lg cursor-pointer my-0.5 text-muted-foreground focus:text-foreground" onClick={() => setDialogOpen("invite")}><UserPlus className="h-4 w-4 mr-2" />Invite to planner</DropdownMenuItem>
              )}
              <DropdownMenuItem className="rounded-lg cursor-pointer my-0.5 text-muted-foreground focus:text-foreground" onClick={() => setDialogOpen("new")}><Plus className="h-4 w-4 mr-2" />New planner</DropdownMenuItem>
              <DropdownMenuItem className="rounded-lg cursor-pointer my-0.5 text-muted-foreground focus:text-foreground" onClick={() => setDialogOpen("settings")}><SlidersHorizontal className="h-4 w-4 mr-2" />Planner Settings & Type</DropdownMenuItem>
              <DropdownMenuItem className="rounded-lg cursor-pointer my-0.5 text-muted-foreground focus:text-foreground" onClick={() => duplicatePlanner()}><Copy className="h-4 w-4 mr-2" />Duplicate</DropdownMenuItem>
              <DropdownMenuSeparator className="bg-white/5 my-1" />
              <DropdownMenuItem onClick={() => deletePlanner()} className="text-[#FF5F56] focus:bg-[#FF5F56]/10 focus:text-[#FF5F56] rounded-lg cursor-pointer my-0.5"><Trash2 className="h-4 w-4 mr-2" />Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <div className="flex flex-col items-center gap-5 mt-1">
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-[#FF5F56]/80 shadow-[inset_0_1px_1px_rgba(0,0,0,0.3)]" />
              <div className="w-2 h-2 rounded-full bg-[#FFBD2E]/80 shadow-[inset_0_1px_1px_rgba(0,0,0,0.3)]" />
              <div className="w-2 h-2 rounded-full bg-[#27C93F]/80 shadow-[inset_0_1px_1px_rgba(0,0,0,0.3)]" />
            </div>
            <DropdownMenu>
               <DropdownMenuTrigger asChild>
                  <button className="liquid-glass press flex h-10 w-10 shrink-0 items-center justify-center rounded-xl relative overflow-hidden hover:opacity-90 transition-opacity">
                    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(61,220,151,0.18),transparent_72%)]" />
                    <img src="/side-bar-logo.png" alt="Capient" className="h-5 w-auto object-contain relative z-10" />
                  </button>
               </DropdownMenuTrigger>
               <DropdownMenuContent className="liquid-glass-dropdown w-64 !rounded-[24px] p-1.5 font-['Questrial',_sans-serif] relative !overflow-hidden" align="start">
                  {planners.map((p) => {
                    const isActive = p.id === active?.id;
                    return (
                      <DropdownMenuItem key={p.id} className={`rounded-lg cursor-pointer my-0.5 ${isActive ? "bg-white/10" : ""}`} onClick={() => handleSwitchPlanner(p.id)}>
                        {(() => {
                          const iconVal = p.custom_config?.iconUrl;
                          const isUrl = iconVal && (iconVal.startsWith("http") || iconVal.startsWith("data:"));
                          const IconComp = iconVal && !isUrl && ICON_MAP[iconVal] ? ICON_MAP[iconVal] : Book;
                          return isUrl ? (
                            <img src={iconVal} className="h-4 w-4 mr-2 rounded-sm object-cover" alt="icon" />
                          ) : (
                            <IconComp className={`h-4 w-4 mr-2 ${isActive ? "text-[#3DDC97]" : "text-muted-foreground"}`} />
                          );
                        })()}
                        <span className={`text-[13px] ${isActive ? "text-white font-semibold" : "text-muted-foreground"}`}>{p.name}</span>
                        {isActive && <Check className="ml-auto h-4 w-4 text-[#3DDC97]" />}
                      </DropdownMenuItem>
                    );
                  })}
               </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}

        {!collapsed && (
          <div className="mt-6 relative group cursor-pointer" onClick={() => setSearchOpen(true)}>
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors z-10" />
            <div className="liquid-glass press w-full h-9 rounded-full flex items-center pl-9 pr-3 text-xs text-muted-foreground group-hover:text-white transition-all">
              Search...
              <div className="ml-auto flex items-center gap-1">
                <span className="bg-white/10 rounded px-1.5 py-[1px] text-[10px] font-mono border border-white/10">⌘</span>
                <span className="bg-white/10 rounded px-1.5 py-[1px] text-[10px] font-mono border border-white/10">K</span>
              </div>
            </div>
          </div>
        )}
        {collapsed && (
           <div className="mt-6 flex justify-center cursor-pointer group" onClick={() => setSearchOpen(true)}>
             <div className="liquid-glass press h-10 w-10 shrink-0 flex items-center justify-center rounded-full transition-colors">
                <Search className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
             </div>
           </div>
        )}
      </SidebarHeader>

      <SidebarContent className={`pb-4 z-10 relative overflow-y-auto ${collapsed ? 'px-0' : 'px-3'}`}>
        {!collapsed && planners.length > 1 && (
          <SidebarGroup className="py-1 px-0 border-b border-white/5 pb-3 mb-1">
            <div className="flex items-center justify-between px-3 mb-1.5">
              <SidebarGroupLabel className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold p-0">Planners ({planners.length})</SidebarGroupLabel>
              <button onClick={() => setDialogOpen("new")} className="text-muted-foreground hover:text-[#3DDC97] transition-colors p-1 rounded-md hover:bg-white/5" title="Create New Planner">
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-1 px-1">
              {planners.map((p) => {
                const isActive = p.id === active?.id;
                return (
                  <button
                    key={p.id}
                    data-planner-context-item=""
                    onClick={() => handleSwitchPlanner(p.id)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      sounds.click();
                      setContextPlanner({
                        planner: p,
                        x: Math.min(e.clientX, window.innerWidth - 228),
                        y: Math.min(e.clientY, window.innerHeight - 280),
                      });
                    }}
                    className={`press w-full relative flex items-center justify-between px-3 py-2 rounded-full text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold transition-colors overflow-hidden cursor-pointer select-none ${
                      isActive
                        ? "text-white"
                        : "text-white/60 hover:bg-white/[0.06] hover:text-white border border-transparent"
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="sidebarActivePlannerPill"
                        className="liquid-glass-bar absolute inset-0 rounded-full bg-gradient-to-r from-[#3DDC97]/18 via-[#3DDC97]/08 to-transparent pointer-events-none z-0"
                        transition={{ type: "spring", stiffness: 460, damping: 34 }}
                      />
                    )}
                    {isActive && (
                      <div className="absolute top-0 inset-x-3 h-[1px] bg-gradient-to-r from-transparent via-[#3DDC97]/70 to-transparent pointer-events-none z-10" />
                    )}
                    <div className="flex items-center gap-2.5 truncate relative z-10">
                      {(() => {
                        const iconVal = p.custom_config?.iconUrl;
                        const isUrl = iconVal && (iconVal.startsWith("http") || iconVal.startsWith("data:"));
                        const IconComp = iconVal && !isUrl && ICON_MAP[iconVal] ? ICON_MAP[iconVal] : Book;
                        return isUrl ? (
                          <img
                            src={iconVal}
                            className="h-3.5 w-3.5 shrink-0 rounded-sm object-cover"
                            alt="icon"
                            onError={(e) => {
                              (e.currentTarget as HTMLElement).style.display = "none";
                            }}
                          />
                        ) : (
                          <IconComp className={`h-3.5 w-3.5 shrink-0 ${isActive ? "text-[#3DDC97]" : "text-white/60"}`} />
                        );
                      })()}
                      <span className={`truncate ${isActive ? "text-white font-bold" : "text-white/70"}`}>{p.name}</span>
                    </div>
                    {isActive && <Check className="h-3.5 w-3.5 shrink-0 text-[#3DDC97] relative z-10 stroke-[2.5]" />}
                  </button>
                );
              })}
            </div>
          </SidebarGroup>
        )}
        <SidebarGroup className="group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:py-2">
          {!collapsed && <SidebarGroupLabel className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-2 mt-2 px-3">Workspace</SidebarGroupLabel>}
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {items.map((item) => {
                const isActive = pathname.startsWith(item.to);
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild tooltip={item.title} className="p-0 h-auto w-full group-data-[collapsible=icon]:!size-10 group-data-[collapsible=icon]:!p-0 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:mt-1">
                      <Link 
                        to={item.to} 
                        preload="intent"
                        className={`press relative flex items-center gap-3 px-3 py-2 w-full rounded-2xl transition-colors duration-200 group group-data-[collapsible=icon]:!p-0 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:!size-10 ${
                          isActive 
                            ? "text-white font-semibold" 
                            : "text-white/60 hover:bg-white/[0.05] hover:text-white border border-transparent"
                        }`}
                      >
                        {isActive && (
                          <motion.div
                            layoutId="sidebarActiveNavPill"
                            className="liquid-glass-bar absolute inset-0 rounded-2xl pointer-events-none z-0"
                            transition={{ type: "spring", stiffness: 460, damping: 34 }}
                          />
                        )}
                        <item.icon className={`relative z-10 h-[16px] w-[16px] transition-colors ${isActive ? "text-[#3DDC97]" : "text-white/60 group-hover:text-white"}`} />
                        <span className="relative z-10 text-[13px] text-white font-medium whitespace-nowrap group-data-[collapsible=icon]:hidden">{item.title}</span>
                        {item.title === "Lumen" && (
                          <span className="relative z-10 ml-auto px-2 py-0.5 rounded-full text-[9.5px] font-semibold tracking-wide liquid-glass bg-white/[0.06] text-[#3DDC97] border border-white/[0.16] shadow-[inset_1px_1px_0_rgba(255,255,255,0.38),inset_-1px_-1px_0_rgba(255,255,255,0.12),0_4px_12px_rgba(0,0,0,0.35)] group-data-[collapsible=icon]:hidden">
                            New
                          </span>
                        )}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup className="mt-4 group-data-[collapsible=icon]:px-0">
          {!collapsed && <SidebarGroupLabel className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-2 px-3">Insights</SidebarGroupLabel>}
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {items2.map((item) => {
                const isActive = pathname.startsWith(item.to);
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild tooltip={item.title} className="p-0 h-auto w-full group-data-[collapsible=icon]:!size-10 group-data-[collapsible=icon]:!p-0 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:mt-1">
                      <Link 
                        to={item.to} 
                        preload="intent"
                        className={`press relative flex items-center gap-3 px-3 py-2 w-full rounded-2xl transition-colors duration-200 group group-data-[collapsible=icon]:!p-0 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:!size-10 ${
                          isActive 
                            ? "text-white font-semibold" 
                            : "text-white/60 hover:bg-white/[0.05] hover:text-white border border-transparent"
                        }`}
                      >
                        {isActive && (
                          <motion.div
                            layoutId="sidebarActiveNavPill"
                            className="liquid-glass-bar absolute inset-0 rounded-2xl pointer-events-none z-0"
                            transition={{ type: "spring", stiffness: 460, damping: 34 }}
                          />
                        )}
                        <item.icon className={`relative z-10 h-[16px] w-[16px] transition-colors ${isActive ? "text-[#3DDC97]" : "text-white/60 group-hover:text-white"}`} />
                        <span className="relative z-10 text-[13px] text-white font-medium whitespace-nowrap group-data-[collapsible=icon]:hidden">{item.title}</span>
                        {item.title === "Taxes" && (
                          <span className="liquid-glass relative z-10 ml-auto text-[9px] font-bold uppercase tracking-widest text-white/85 px-2 py-0.5 rounded-full group-data-[collapsible=icon]:hidden">
                            Beta
                          </span>
                        )}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {!collapsed && (
          <div className="mt-auto px-3 mb-3">
            <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#070908] p-3.5 shadow-xl group transition-all hover:border-white/15">
              {/* Animated Solid Emerald Aurora Waves */}
              <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-2xl z-0">
                <style>{`
                  @keyframes sb-wave-1 {
                    0%, 100% { transform: translate3d(0, 0, 0) scale(1, 1); }
                    50% { transform: translate3d(-15px, 8px, 0) scale(1.05, 0.95); }
                  }
                  @keyframes sb-wave-2 {
                    0%, 100% { transform: translate3d(0, 0, 0) scale(1, 1); }
                    50% { transform: translate3d(18px, -10px, 0) scale(0.95, 1.06); }
                  }
                  @keyframes sb-wave-3 {
                    0%, 100% { transform: translate3d(0, 0, 0) scale(1, 1); }
                    50% { transform: translate3d(-10px, -6px, 0) scale(1.04, 0.96); }
                  }
                  @keyframes sb-wave-4 {
                    0%, 100% { transform: translate3d(0, 0, 0) scale(1, 1); }
                    50% { transform: translate3d(12px, 5px, 0) scale(0.96, 1.04); }
                  }
                  .sb-anim-1 { animation: sb-wave-1 9s ease-in-out infinite; transform-origin: center bottom; }
                  .sb-anim-2 { animation: sb-wave-2 12s ease-in-out infinite 0.5s; transform-origin: center bottom; }
                  .sb-anim-3 { animation: sb-wave-3 10s ease-in-out infinite 1s; transform-origin: center bottom; }
                  .sb-anim-4 { animation: sb-wave-4 8s ease-in-out infinite 1.5s; transform-origin: center bottom; }
                `}</style>

                {!isMobile ? (
                  <div className="absolute -bottom-6 inset-x-[-20%] h-[130%] opacity-80 filter blur-[30px] transition-all">
                    <svg viewBox="0 0 600 320" className="w-full h-full" preserveAspectRatio="none">
                      <g className="sb-anim-1">
                        <path d="M 0,80 Q 150,20 300,95 T 600,60 L 600,320 L 0,320 Z" fill="#047857" />
                      </g>
                      <g className="sb-anim-2">
                        <path d="M 0,135 Q 160,60 320,135 T 600,105 L 600,320 L 0,320 Z" fill="#3DDC97" />
                      </g>
                      <g className="sb-anim-3">
                        <path d="M 0,175 Q 150,100 300,170 T 600,150 L 600,320 L 0,320 Z" fill="#6ee7b7" />
                      </g>
                      <g className="sb-anim-4">
                        <path d="M 0,215 Q 140,145 280,215 T 500,220 L 500,320 L 0,320 Z" fill="#ffffff" />
                      </g>
                    </svg>
                  </div>
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-tr from-[#047857]/25 via-[#3DDC97]/15 to-transparent pointer-events-none" />
                )}

                {/* Subtle top fade for readability */}
                <div className="absolute inset-0 bg-gradient-to-b from-[#070908]/90 via-[#070908]/40 to-transparent z-0" />
              </div>

              {/* Clean Executive Card Content */}
              <div className="relative z-10">
                <div className="flex items-center justify-between">
                  <span className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-xs text-white tracking-tight">
                    Beta Access
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#3DDC97] opacity-75 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                </div>
                <p className="text-[10.5px] text-white/60 font-light mt-1 leading-relaxed font-['Questrial',_sans-serif]">
                  Early preview features
                </p>
              </div>
            </div>
          </div>
        )}
      </SidebarContent>

      <SidebarFooter className={`py-4 z-10 relative ${collapsed ? 'px-0' : 'px-4'}`}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className={`w-full justify-start h-auto bg-white/[0.02] border border-white/5 hover:border-white/10 hover:bg-white/[0.04] transition-all rounded-[14px] ${collapsed ? 'p-0 h-10 w-10 shrink-0 flex items-center justify-center mx-auto' : 'p-2.5'}`}>
              <Avatar className={`${collapsed ? 'h-7 w-7 rounded-lg' : 'h-8 w-8 rounded-[10px]'} border border-white/10 shadow-sm`}>
                <AvatarImage src={profile?.avatar_url} />
                <AvatarFallback className={`bg-primary/15 text-primary text-xs font-semibold ${collapsed ? 'rounded-lg' : 'rounded-[10px]'}`}>{(profile?.display_name ?? profile?.email ?? "U").toString().charAt(0).toUpperCase()}</AvatarFallback>
              </Avatar>
              {!collapsed && (
                <div className="ml-3 text-left overflow-hidden flex-1">
                  <div className="text-[13px] font-medium text-foreground truncate">{profile?.display_name ?? "You"}</div>
                  <div className="text-[11px] text-muted-foreground truncate">{profile?.email}</div>
                </div>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="liquid-glass-dropdown w-56 !rounded-[24px] p-1.5 font-['Questrial',_sans-serif] relative !overflow-hidden">
            <div className="absolute inset-0 rounded-2xl border border-primary/20 pointer-events-none [mask-image:linear-gradient(to_top_right,black_0%,transparent_60%)]" />
            <div className="absolute -bottom-12 -left-12 w-32 h-32 bg-primary/20 blur-[40px] rounded-full pointer-events-none" />
            <DropdownMenuLabel className="font-normal p-2 flex items-center gap-2.5">
              <Avatar className="h-8 w-8 rounded-full border border-white/10 shadow-sm">
                <AvatarImage src={profile?.avatar_url} />
                <AvatarFallback className="bg-primary/15 text-primary text-xs font-semibold">{(profile?.display_name ?? profile?.email ?? "U").toString().charAt(0).toUpperCase()}</AvatarFallback>
              </Avatar>
              <div className="flex flex-col overflow-hidden">
                <span className="text-[13px] font-medium text-foreground truncate">{profile?.display_name ?? "You"}</span>
                <span className="text-[11px] text-muted-foreground truncate">{profile?.email}</span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="bg-white/5 my-1" />
            <DropdownMenuItem asChild className="rounded-lg cursor-pointer my-0.5 text-muted-foreground focus:text-foreground"><Link to="/app/profile"><User className="h-4 w-4 mr-2" />Profile & Account</Link></DropdownMenuItem>
            <DropdownMenuItem asChild className="rounded-lg cursor-pointer my-0.5 text-muted-foreground focus:text-foreground"><Link to="/app/preferences"><Settings className="h-4 w-4 mr-2" />Preferences</Link></DropdownMenuItem>
            <DropdownMenuSeparator className="bg-white/5 my-1" />
            <DropdownMenuItem onSelect={(e) => { e.preventDefault(); setSignOutOpen(true); }} className="text-[#FF5F56] rounded-lg cursor-pointer focus:bg-[#FF5F56]/10 focus:text-[#FF5F56] my-0.5"><LogOut className="h-4 w-4 mr-2" />Sign out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarFooter>

      <CommandDialog open={searchOpen} onOpenChange={setSearchOpen}>
        <CommandInput placeholder="Type a command or search..." />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Workspace">
            {items.map((item) => (
              <CommandItem 
                key={item.to} 
                onSelect={() => { 
                  navigate({ to: item.to, params: { plannerId } }); 
                  setSearchOpen(false); 
                }}
                className="cursor-pointer"
              >
                <item.icon className="mr-2 h-4 w-4 text-muted-foreground" />
                <span>{item.title}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Insights">
            {items2.map((item) => (
              <CommandItem 
                key={item.to} 
                onSelect={() => { 
                  navigate({ to: item.to, params: { plannerId } }); 
                  setSearchOpen(false); 
                }}
                className="cursor-pointer"
              >
                <item.icon className="mr-2 h-4 w-4 text-muted-foreground" />
                <span>{item.title}</span>
              </CommandItem>
            ))}
            {plannerId && (
              <CommandItem
                onSelect={() => {
                  navigate({ to: "/app/p/$plannerId/changelog", params: { plannerId } });
                  setSearchOpen(false);
                }}
                className="cursor-pointer"
              >
                <History className="mr-2 h-4 w-4 text-[#3DDC97]" />
                <span>Changelog (v0.35)</span>
              </CommandItem>
            )}
          </CommandGroup>
        </CommandList>
      </CommandDialog>

      <Dialog open={dialogOpen === "new" || dialogOpen === "settings" || dialogOpen === "rename"} onOpenChange={(open) => !open && setDialogOpen(null)}>
        <DialogContent className="liquid-glass-panel max-w-lg text-white rounded-[28px]">
          <DialogHeader>
            <DialogTitle className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-lg">
              {dialogOpen === "new"
                ? "Create New Planner"
                : dialogOpen === "rename"
                  ? "Rename Planner"
                  : "Planner Settings & Workspace Type"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <label className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white/80 block mb-1.5">Planner Name</label>
              <Input 
                value={name} 
                onChange={(e) => setName(e.target.value)} 
                placeholder="e.g. Agency Pro, Venture 2026..." 
                className="bg-white/5 border-white/10 rounded-xl text-white text-xs h-9"
              />
            </div>

            {dialogOpen === "settings" && (
              <div>
                <label className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white/80 block mb-1.5">Planner Icon</label>
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="flex-1">
                      <Select 
                        value={PRESET_ICONS.some(p => p.id === iconUrl) ? iconUrl : "Building"} 
                        onValueChange={(val) => setIconUrl(val)}
                      >
                        <SelectTrigger className="liquid-glass press rounded-full text-white text-xs h-9 px-3.5">
                          <SelectValue placeholder="Choose an icon" />
                        </SelectTrigger>
                        <SelectContent className="liquid-glass-panel text-white rounded-2xl max-h-[250px]">
                          {PRESET_ICONS.map((preset, idx) => {
                            const PresetIcon = ICON_MAP[preset.id];
                            return (
                              <SelectItem key={idx} value={preset.id} className="text-xs py-2">
                                <div className="flex items-center gap-3">
                                  <PresetIcon className="h-4 w-4 text-[#3DDC97]" />
                                  <span>{preset.name}</span>
                                </div>
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {(dialogOpen === "new" || dialogOpen === "settings") && (
              <div>
                <label className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white/80 block mb-1.5">Planner Workspace Type / Preset</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
                  {WORKSPACE_TYPES.map(wt => {
                    const currentSelected = dialogOpen === "new" ? newWorkspaceType : editWorkspaceType;
                    const isSel = currentSelected === wt.id;
                    return (
                      <button
                        key={wt.id}
                        type="button"
                        onClick={() => dialogOpen === "new" ? setNewWorkspaceType(wt.id) : setEditWorkspaceType(wt.id)}
                        className={`p-2.5 rounded-xl border text-left text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold transition-all flex flex-col justify-between ${
                          isSel
                            ? "bg-[#3DDC97]/20 border-[#3DDC97] text-[#3DDC97]"
                            : "bg-black/40 border-white/10 text-white/70 hover:bg-white/5"
                        }`}
                      >
                        <span>{wt.title}</span>
                        <span className="text-[10px] text-muted-foreground font-normal line-clamp-1 mt-0.5">{wt.description}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setDialogOpen(null)} className="rounded-xl text-xs font-bold text-muted-foreground hover:text-white">Cancel</Button>
            <Button onClick={dialogOpen === "new" ? createPlanner : updatePlannerSettings} className="bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black rounded-xl text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold">
              {dialogOpen === "new" ? "Initialize Planner" : "Save Settings"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <InviteDialog 
        plannerId={active?.id || ""} 
        open={dialogOpen === "invite"} 
        onOpenChange={(open) => !open && setDialogOpen(null)} 
      />

      <AlertDialog open={signOutOpen} onOpenChange={setSignOutOpen}>
        <AlertDialogContent className="bg-[#050a0a] border-white/10">
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure you want to sign out?</AlertDialogTitle>
            <AlertDialogDescription>
              You will be redirected to the login page.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-transparent border-white/10 hover:bg-white/5">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={signOut} className="bg-destructive hover:bg-destructive/90 text-destructive-foreground">Sign out</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete / Remove Access Planner Confirmation Modal */}
      <AlertDialog open={!!plannerToDelete} onOpenChange={(open) => { if (!open && !isDeletingPlanner) setPlannerToDelete(null); }}>
        <AlertDialogContent className="liquid-glass-dropdown border-white/10 text-white !rounded-[26px] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-['Samsung_Sharp_Sans',_sans-serif] text-lg flex items-center gap-2.5 text-white">
              <span className="liquid-glass h-8 w-8 rounded-full inline-flex items-center justify-center shrink-0">
                <Trash2 className="h-4 w-4 text-[#FF5F56]" />
              </span>
              {plannerToDelete && currentUserId && plannerToDelete.user_id !== currentUserId
                ? "Leave Shared Planner?"
                : "Delete Planner?"}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-white/65 font-['Questrial',_sans-serif] leading-relaxed">
              {plannerToDelete && currentUserId && plannerToDelete.user_id !== currentUserId ? (
                <>
                  Remove your access to <span className="text-white font-semibold">"{plannerToDelete?.name}"</span>? It will disappear from your sidebar and you will no longer have access unless re-invited.
                </>
              ) : (
                <>
                  Are you sure you want to permanently delete <span className="text-white font-semibold">"{plannerToDelete?.name}"</span>? All transactions, accounts, and records inside this planner will be removed and cannot be undone.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-2 mt-2">
            <AlertDialogCancel disabled={isDeletingPlanner} className="liquid-glass press border-0 bg-transparent hover:bg-transparent text-white text-xs rounded-full px-4 h-9">
              Cancel
            </AlertDialogCancel>
            <Button
              type="button"
              disabled={isDeletingPlanner}
              onClick={confirmDeletePlanner}
              className="press bg-[#FF5F56] hover:bg-[#FF5F56]/90 text-white font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-xs rounded-full px-5 h-9 gap-1.5"
            >
              {isDeletingPlanner && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {isDeletingPlanner
                ? "Removing..."
                : plannerToDelete && currentUserId && plannerToDelete.user_id !== currentUserId
                  ? "Remove Access"
                  : "Delete Planner"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Custom Right-Click Context Menu for Sidebar Planners */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {contextPlanner && (
            <motion.div
              key={`${contextPlanner.planner.id}-${contextPlanner.x}-${contextPlanner.y}`}
              ref={plannerContextRef}
              initial={{ opacity: 0, scale: 0.68, y: -6, filter: "blur(6px)" }}
              animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
              exit={{
                opacity: 0,
                scale: 0.72,
                y: -4,
                filter: "blur(5px)",
                transition: { duration: 0.16, ease: [0.4, 0, 0.2, 1] },
              }}
              transition={{ type: "spring", stiffness: 480, damping: 22, mass: 0.65 }}
              style={{
                position: "fixed",
                left: contextPlanner.x,
                top: contextPlanner.y,
                zIndex: 9999,
                transformOrigin: "top left",
              }}
              className="liquid-glass-dropdown w-52 rounded-2xl p-1.5 text-white shadow-2xl"
            >
              <div className="px-2.5 py-1.5 text-[11px] font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-[#3DDC97] truncate border-b border-white/10 mb-1">
                {contextPlanner.planner.name}
              </div>
              {contextPlanner.planner.id !== active?.id && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.click();
                    handleSwitchPlanner(contextPlanner.planner.id);
                    setContextPlanner(null);
                  }}
                  className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-xs text-white/85 hover:bg-white/[0.12] hover:text-white transition-colors text-left cursor-pointer"
                >
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#3DDC97]" />
                  <span>Open Planner</span>
                </button>
              )}
              <button
                type="button"
                onClick={async () => {
                  sounds.click();
                  const target = contextPlanner.planner;
                  setContextPlanner(null);
                  if (target.id !== active?.id) await handleSwitchPlanner(target.id);
                  setDialogOpen("rename");
                }}
                className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-xs text-white/85 hover:bg-white/[0.12] hover:text-white transition-colors text-left cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-white/70" />
                <span>Rename Planner</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  sounds.click();
                  const target = contextPlanner.planner;
                  setContextPlanner(null);
                  if (target.id !== active?.id) await handleSwitchPlanner(target.id);
                  setDialogOpen("settings");
                }}
                className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-xs text-white/85 hover:bg-white/[0.12] hover:text-white transition-colors text-left cursor-pointer"
              >
                <Settings className="h-3.5 w-3.5 text-white/70" />
                <span>Planner Settings</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.click();
                  const target = contextPlanner.planner;
                  setContextPlanner(null);
                  duplicatePlanner(target);
                }}
                className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-xs text-white/85 hover:bg-white/[0.12] hover:text-white transition-colors text-left cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5 text-white/70" />
                <span>Duplicate Planner</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  sounds.click();
                  const target = contextPlanner.planner;
                  setContextPlanner(null);
                  if (target.id !== active?.id) await handleSwitchPlanner(target.id);
                  setDialogOpen("invite");
                }}
                className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-xs text-white/85 hover:bg-white/[0.12] hover:text-white transition-colors text-left cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5 text-white/70" />
                <span>Invite Collaborator</span>
              </button>
              <div className="my-1 h-[1px] bg-white/10" />
              <button
                type="button"
                onClick={() => {
                  sounds.click();
                  const target = contextPlanner.planner;
                  setContextPlanner(null);
                  deletePlanner(target);
                }}
                className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-xs text-[#FF5F56] hover:bg-[#FF5F56]/15 transition-colors text-left cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete Planner</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </Sidebar>
  );
}