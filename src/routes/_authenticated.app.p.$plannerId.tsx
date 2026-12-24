import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_FOLDERS, CURRENCIES } from "@/lib/format";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { LoadingSpinner, PageTransition } from "@/components/ui/loading-spinner";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { InviteDialog } from "@/components/invite-dialog";
import { Plus, UserMinus, ShieldAlert, Key, Bug } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useState } from "react";

export const Route = createFileRoute("/_authenticated/app/p/$plannerId")({
  component: PlannerLayout,
});

function PlannerLayout() {
  const { plannerId } = Route.useParams();
  const navigate = useNavigate();
  const resolvedPathname = useRouterState({
    select: (s) => s.resolvedLocation?.pathname ?? s.location.pathname,
  });
  const qc = useQueryClient();
  const [openDialogs, setOpenDialogs] = useState<Record<string, boolean>>({});
  const [inviteOpen, setInviteOpen] = useState(false);

  // Validate planner exists and is owned by user
  const { data: planner, isError, isLoading } = useQuery({
    queryKey: ["planner", plannerId],
    queryFn: async () => {
      const { data, error } = await supabase.from("planners").select("*").eq("id", plannerId).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const localConfigs = JSON.parse(localStorage.getItem("capient_planner_configs") || "{}");
      const type = (data as any).workspace_type || localConfigs[data.id]?.workspace_type || "personal";
      if (!(data as any).workspace_type && type) {
        (supabase.from("planners") as any).update({ workspace_type: type }).eq("id", plannerId).then();
      }
      return {
        ...data,
        workspace_type: type,
        custom_config: (data as any).custom_config || localConfigs[data.id]?.custom_config || {}
      };
    },
  });

  const { data: collaborators = [] } = useQuery({
    queryKey: ["collaborators", plannerId],
    queryFn: async () => {
      if (!planner) return [];

      try {
        const { data, error } = await (supabase as any).rpc("get_collaborator_details", { p_planner_id: plannerId });
        if (error) {
          console.error("RPC get_collaborator_details failed", error);
          throw error;
        }
        if (data && Array.isArray(data) && data.length > 0) {
          return data;
        }
      } catch (err) {
        console.error("Failed to fetch collaborators from RPC", err);
      }
      return [];
    },
    enabled: !!planner,
  });

  // Seed default categories + folders on first load per planner
  useEffect(() => {
    if (!planner) return;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { count: catCount } = await supabase
        .from("expense_categories")
        .select("id", { count: "exact", head: true })
        .eq("planner_id", planner.id);
      if ((catCount ?? 0) === 0) {
        await supabase.from("expense_categories").insert(
          DEFAULT_EXPENSE_CATEGORIES.map((c) => ({ user_id: user.id, planner_id: planner.id, name: c.name, color: c.color })),
        );
        qc.invalidateQueries({ queryKey: ["expense_categories", planner.id] });
      }
      const { count: fCount } = await supabase
        .from("doc_folders")
        .select("id", { count: "exact", head: true })
        .eq("planner_id", planner.id);
      if ((fCount ?? 0) === 0) {
        await supabase.from("doc_folders").insert(
          DEFAULT_FOLDERS.map((f) => ({ user_id: user.id, planner_id: planner.id, name: f, is_system: true })),
        );
      }
      // Update last planner id
      await supabase.from("profiles").update({ last_planner_id: planner.id }).eq("id", user.id);
    })();
  }, [planner, qc]);

  const handleRemoveCollaborator = async (userId: string) => {
    if (!planner) return;
    const { data, error } = await (supabase as any).from("planner_collaborators").delete().eq("planner_id", planner.id).eq("user_id", userId).select();
    if (error) {
      toast.error(error.message);
    } else if (!data || data.length === 0) {
      toast.error("You don't have permission to remove this collaborator.");
    } else {
      toast.success("Collaborator removed");
      qc.invalidateQueries({ queryKey: ["collaborators", plannerId] });
      setOpenDialogs((prev) => ({ ...prev, [userId]: false }));
    }
  };

  useEffect(() => {
    if (!isLoading && (isError || !planner)) navigate({ to: "/app" });
  }, [isLoading, isError, planner, navigate]);

  if (isLoading) {
    return <LoadingSpinner />;
  }

  return (
    <SidebarProvider defaultOpen>
      <div className={`min-h-screen flex w-full bg-transparent relative ${resolvedPathname.endsWith("/lumen") ? "pb-0" : "pb-[80px] md:pb-0"}`}>

        <div className="hidden md:flex relative z-10">
          <AppSidebar currentPlannerId={plannerId} />
        </div>
        <SidebarInset className="flex-1 overflow-hidden relative z-10">
          <header className="hidden md:flex sticky top-0 z-20 h-14 items-center gap-4 px-4 bg-[#0b0e0c] border-b border-white/5 transition-all duration-300 relative">
            <SidebarTrigger className="text-muted-foreground hover:text-foreground transition-colors -ml-2 h-8 w-8 relative z-10" />
            <div className="text-[15px] font-medium text-foreground truncate flex-1 tracking-wide ml-2 relative z-10">
              {planner?.name ?? ""}
            </div>
            {planner && (
              <div className="flex items-center gap-4 relative z-10">
                <TooltipProvider delayDuration={200}>
                  <div className="flex -space-x-2">
                    {collaborators.slice(0, 5).map((collab: any, i: number) => {
                      const isOwner = collab.id === planner.user_id;
                      return (
                        <Dialog
                          key={collab.id || i}
                          open={openDialogs[collab.id]}
                          onOpenChange={(open) => setOpenDialogs(prev => ({ ...prev, [collab.id]: open }))}
                        >
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <DialogTrigger asChild>
                                <button className="rounded-full border-2 border-[#0b0e0c] shadow-md transition-transform hover:scale-110 hover:z-20 relative cursor-pointer outline-none focus-visible:ring-2 bg-[#111312] flex items-center justify-center group h-8 w-8">
                                  <Avatar className="h-full w-full opacity-100">
                                    <AvatarImage src={collab.avatar_url} />
                                    <AvatarFallback className="bg-primary/20 text-primary font-semibold text-[11px]">
                                      {(collab.display_name || "U").charAt(0).toUpperCase()}
                                    </AvatarFallback>
                                  </Avatar>
                                  <div className="absolute inset-0 rounded-full border border-primary/40 pointer-events-none group-hover:border-primary/80 transition-colors" />
                                </button>
                              </DialogTrigger>
                            </TooltipTrigger>
                            <TooltipContent side="bottom" className="text-xs">
                              {collab.display_name || collab.email} {isOwner && "(Owner)"}
                            </TooltipContent>
                          </Tooltip>

                          <DialogContent className="sm:max-w-[400px]">
                            <DialogHeader>
                              <DialogTitle>Collaborator Details</DialogTitle>
                              <DialogDescription>
                                Access controls and information for this user.
                              </DialogDescription>
                            </DialogHeader>
                            <div className="flex flex-col items-center justify-center py-6">
                              <Avatar className="h-20 w-20 mb-4 border-4 border-white/5 shadow-xl ring-2 ring-primary/20">
                                <AvatarImage src={collab.avatar_url} />
                                <AvatarFallback className="text-2xl font-medium">
                                  {(collab.display_name || "U").charAt(0).toUpperCase()}
                                </AvatarFallback>
                              </Avatar>
                              <h3 className="text-lg font-display">{collab.display_name || "Unknown User"}</h3>
                              <p className="text-sm text-muted-foreground">{collab.email}</p>

                              <div className="mt-6 w-full flex items-center justify-between p-4 bg-white/5 rounded-xl border border-hairline">
                                <div className="flex items-center gap-3">
                                  {isOwner ? <Key className="h-5 w-5 text-emerald-500" /> : <ShieldAlert className="h-5 w-5 text-blue-400" />}
                                  <div className="text-left">
                                    <p className="text-sm font-medium">{isOwner ? "Owner" : "Collaborator"}</p>
                                    <p className="text-xs text-muted-foreground">{isOwner ? "Full access to settings and billing" : "Standard access"}</p>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {!isOwner && (
                              <div className="pt-4 border-t border-hairline flex justify-end">
                                <Button variant="destructive" className="w-full sm:w-auto" onClick={() => handleRemoveCollaborator(collab.id)}>
                                  <UserMinus className="h-4 w-4 mr-2" />
                                  Remove Access
                                </Button>
                              </div>
                            )}
                          </DialogContent>
                        </Dialog>
                      );
                    })}
                    {collaborators.length > 5 && (
                      <div className="h-7 w-7 rounded-full border-2 border-background bg-elevated flex items-center justify-center text-[10px] font-medium text-muted-foreground shadow-md z-10 relative">
                        +{collaborators.length - 5}
                      </div>
                    )}
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button 
                          onClick={() => setInviteOpen(true)}
                          className="liquid-glass press h-8 w-8 rounded-full flex items-center justify-center text-white/85 hover:text-white z-10 relative transition-colors cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="text-xs">Invite Collaborators</TooltipContent>
                    </Tooltip>
                  </div>
                </TooltipProvider>
                <div className="flex items-center gap-3 border-l border-white/10 pl-4">
                  <span className="text-[10px] text-muted-foreground uppercase tracking-widest font-semibold hidden sm:inline-block">Currency</span>
                  <Select
                    value={planner.currency ?? "USD"}
                    onValueChange={async (v) => {
                      const { error } = await supabase.from("planners").update({ currency: v }).eq("id", planner.id);
                      if (error) return toast.error(error.message);
                      qc.invalidateQueries({ queryKey: ["planner", planner.id] });
                      qc.invalidateQueries({ queryKey: ["planners"] });
                      toast.success(`Currency set to ${v}`);
                    }}
                  >
                    <SelectTrigger className="liquid-glass press h-8 w-[90px] rounded-full text-xs transition-colors">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper" sideOffset={8} align="end" className="liquid-glass-panel !rounded-2xl p-1.5 relative !overflow-hidden">
                      {CURRENCIES.map((c) => (
                        <SelectItem key={c} value={c} className="text-xs cursor-pointer rounded-xl my-0.5 focus:bg-white/10 focus:text-white relative z-10">{c}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </header>

          {/* Mobile Top Bar */}
          <header className="md:hidden sticky top-0 z-20 h-16 flex items-center justify-between px-4 bg-[#0b0e0c]/90 backdrop-blur-md border-b border-white/5 transition-all duration-300">
            <img src="/full-logo-1.png" alt="Ledgerly" className="h-7 object-contain" />
            
            <div className="flex items-center gap-3">
              <div className="flex -space-x-2 items-center">
                {collaborators.slice(0, 3).map((collab: any, i: number) => (
                  <Avatar key={collab.id || i} className="h-8 w-8 border border-[#3DDC97]/60 bg-[#0b0e0c] relative z-10 shadow-sm">
                    <AvatarImage src={collab.avatar_url} />
                    <AvatarFallback className="bg-transparent text-white font-medium text-[10px]">
                      {(collab.display_name || "U").charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                ))}
                <button 
                  onClick={() => setInviteOpen(true)}
                  className="liquid-glass press h-8 w-8 rounded-full flex items-center justify-center text-white/75 hover:text-white z-20 relative transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          </header>

          <main
            className={
              resolvedPathname.endsWith("/lumen")
                ? "p-0 overflow-hidden min-w-0 max-w-full flex-1 flex flex-col relative h-[calc(100dvh-64px)] md:h-[calc(100dvh-56px)]"
                : "p-4 md:p-6 overflow-y-auto min-w-0 max-w-full overflow-x-hidden relative"
            }
          >
            <div
              key={resolvedPathname}
              className={
                resolvedPathname.endsWith("/lumen")
                  ? "w-full h-full flex-1 flex flex-col min-h-0"
                  : "tab-stagger w-full min-h-full"
              }
            >
              <Outlet />
            </div>
          </main>
        </SidebarInset>
        <MobileBottomNav />

        {planner && (
          <InviteDialog 
            plannerId={planner.id} 
            open={inviteOpen} 
            onOpenChange={setInviteOpen} 
          />
        )}
      </div>
    </SidebarProvider>
  );
}

