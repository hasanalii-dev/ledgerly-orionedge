import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { format } from "date-fns";
import { Users, Bug, CheckCircle, Clock, LineChart as LineChartIcon, Megaphone, Code, Image as ImageIcon, Save, Eye, Globe, Mail, Trash2, Search, Reply, MessageSquare, ShieldCheck } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LayoutGroup } from "framer-motion";
import { LiquidGlassPillBean, LiquidGlassSegmented } from "@/components/ui/liquid-glass-pills";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LineChart, BarChart, Bar, Line, XAxis, YAxis, Tooltip as RTooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { getAdConfigs, saveAdConfig, AdSlotConfig, DEFAULT_AD_SLOTS } from "@/lib/ad-config";

export const Route = createFileRoute("/_authenticated/app/admin")({
  component: AdminPanel,
});

function AdminPanel() {
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [adminTab, setAdminTab] = useState("analytics");
  const [userChartType, setUserChartType] = useState<"bar" | "line">("bar");
  const [visitorChartType, setVisitorChartType] = useState<"bar" | "line">("line");

  const { data: dbAdSlots, refetch: refetchDbAds } = useQuery({
    queryKey: ["admin_ad_slots"],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("ad_slots").select("*");
      if (error) {
        console.warn("Could not fetch ad_slots from DB:", error);
        return getAdConfigs();
      }
      const record: Record<string, AdSlotConfig> = { ...getAdConfigs() };
      (data || []).forEach((row: any) => {
        record[row.id] = {
          id: row.id,
          page: row.page,
          title: row.title,
          enabled: row.enabled,
          type: row.type,
          imageUrl: row.image_url ?? undefined,
          targetUrl: row.target_url ?? undefined,
          altText: row.alt_text ?? undefined,
          customCode: row.custom_code ?? undefined,
          badgeText: row.badge_text ?? undefined,
        };
      });
      return record;
    },
  });

  const adConfigs = dbAdSlots || getAdConfigs();

  const [selectedPlacementId, setSelectedPlacementId] = useState<string>("dashboard_banner");
  const [editingSlot, setEditingSlot] = useState<AdSlotConfig>(() => {
    const current = getAdConfigs();
    return current["dashboard_banner"] || DEFAULT_AD_SLOTS[0];
  });

  // Sync editingSlot when DB data loads
  useEffect(() => {
    if (dbAdSlots && dbAdSlots[selectedPlacementId]) {
      setEditingSlot({ ...dbAdSlots[selectedPlacementId] });
    }
  }, [dbAdSlots]);

  const handleSelectPlacement = (placementId: string) => {
    setSelectedPlacementId(placementId);
    if (adConfigs[placementId]) {
      setEditingSlot({ ...adConfigs[placementId] });
    }
  };

  const handleSaveAd = async () => {
    try {
      const payload = {
        id: editingSlot.id,
        page: editingSlot.page,
        title: editingSlot.title,
        enabled: editingSlot.enabled,
        type: editingSlot.type,
        image_url: editingSlot.imageUrl || null,
        target_url: editingSlot.targetUrl || null,
        alt_text: editingSlot.altText || null,
        custom_code: editingSlot.customCode || null,
        badge_text: editingSlot.badgeText || null,
        updated_at: new Date().toISOString(),
      };

      const { error } = await (supabase as any).from("ad_slots").upsert(payload);
      if (error) throw error;

      saveAdConfig(editingSlot); // local cache fallback
      qc.invalidateQueries({ queryKey: ["ad_slot"] });
      qc.invalidateQueries({ queryKey: ["admin_ad_slots"] });
      refetchDbAds();
      toast.success(`Ad placement "${editingSlot.title}" saved universally to database!`);
    } catch (err: any) {
      toast.error("Failed to save ad to database: " + err.message);
    }
  };

  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      return { ...data, email: user.email };
    },
  });

  useEffect(() => {
    if (!profileLoading && profile?.email !== 'hasanalijaffe@gmail.com') {
      navigate({ to: "/app" });
    }
  }, [profile, profileLoading, navigate]);

  const { data: users, isLoading: usersLoading } = useQuery({
    queryKey: ["admin_users"],
    queryFn: async () => {
      const { data } = await supabase.rpc("get_admin_users");
      return data || [];
    },
    enabled: profile?.email === 'hasanalijaffe@gmail.com',
  });

  const { data: selectedUserOnboarding, isLoading: onboardingLoading } = useQuery({
    queryKey: ["admin_user_onboarding", selectedUser?.id],
    queryFn: async () => {
      if (!selectedUser?.id) return null;
      const { data } = await supabase.from("user_onboarding").select("*").eq("id", selectedUser.id).maybeSingle();
      return data || { noData: true };
    },
    enabled: !!selectedUser?.id && profile?.email === 'hasanalijaffe@gmail.com',
  });

  const { data: bugReports, isLoading: bugsLoading, error: bugsError } = useQuery({
    queryKey: ["admin_bug_reports"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bug_reports")
        .select(`*, profiles(display_name, avatar_url)`)
        .order("created_at", { ascending: false });
      
      if (error) {
        console.error("Bug reports fetch error:", error);
        throw error;
      }
      return data || [];
    },
    enabled: profile?.email === 'hasanalijaffe@gmail.com',
  });

  const { data: analytics, isLoading: analyticsLoading } = useQuery({
    queryKey: ["admin_analytics"],
    queryFn: async () => {
      const { data } = await supabase
        .from("site_analytics")
        .select("*")
        .order("created_at", { ascending: false });
      return data || [];
    },
    enabled: profile?.email === 'hasanalijaffe@gmail.com',
  });

  const [contactSearch, setContactSearch] = useState("");
  const [contactFilterStatus, setContactFilterStatus] = useState<string>("all");
  const [selectedContactMsg, setSelectedContactMsg] = useState<any>(null);

  const { data: contactMessages = [], isLoading: contactLoading } = useQuery({
    queryKey: ["admin_contact_messages"],
    queryFn: async () => {
      const local = JSON.parse(localStorage.getItem("capient_contact_messages") || "[]");
      const { data, error } = await supabase
        .from("contact_messages" as any)
        .select("*")
        .order("created_at", { ascending: false });
      if (error || !data) {
        return local;
      }
      // Merge unique messages by ID or email+created_at
      const map = new Map<string, any>();
      local.forEach((m: any) => map.set(m.id, m));
      data.forEach((m: any) => map.set(m.id, m));
      return Array.from(map.values()).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    },
    enabled: profile?.email === 'hasanalijaffe@gmail.com',
  });

  const updateContactStatus = async (id: string, status: string) => {
    // Local cache update
    try {
      const local = JSON.parse(localStorage.getItem("capient_contact_messages") || "[]");
      const updatedLocal = local.map((m: any) => m.id === id ? { ...m, status } : m);
      localStorage.setItem("capient_contact_messages", JSON.stringify(updatedLocal));
    } catch (e) {}

    const { error } = await supabase.from("contact_messages" as any).update({ status }).eq("id", id);
    toast.success(`Message marked as ${status}`);
    qc.invalidateQueries({ queryKey: ["admin_contact_messages"] });
    if (selectedContactMsg && selectedContactMsg.id === id) {
      setSelectedContactMsg({ ...selectedContactMsg, status });
    }
  };

  const deleteContactMessage = async (id: string) => {
    // Local cache deletion
    try {
      const local = JSON.parse(localStorage.getItem("capient_contact_messages") || "[]");
      const updatedLocal = local.filter((m: any) => m.id !== id);
      localStorage.setItem("capient_contact_messages", JSON.stringify(updatedLocal));
    } catch (e) {}

    await supabase.from("contact_messages" as any).delete().eq("id", id);
    toast.success("Message deleted successfully");
    qc.invalidateQueries({ queryKey: ["admin_contact_messages"] });
    if (selectedContactMsg && selectedContactMsg.id === id) {
      setSelectedContactMsg(null);
    }
  };

  const resolveBug = async (id: string) => {
    const { error } = await supabase.from("bug_reports").update({ status: 'resolved' }).eq("id", id);
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Bug marked as resolved");
      qc.invalidateQueries({ queryKey: ["admin_bug_reports"] });
    }
  };

  if (profileLoading || profile?.email !== 'hasanalijaffe@gmail.com') {
    return <div className="min-h-screen bg-background flex items-center justify-center">Loading...</div>;
  }

  // Aggregate Users by Month
  const monthlyUsers = (users || []).reduce((acc: any, user: any) => {
    const month = format(new Date(user.created_at), 'MMM yyyy');
    const existing = acc.find((a: any) => a.month === month);
    if (existing) {
      existing.users += 1;
    } else {
      acc.push({ month, users: 1 });
    }
    return acc;
  }, []).reverse();

  // Aggregate Visitors/Clicks by Day
  const dailyAnalytics = (analytics || []).reduce((acc: any, item: any) => {
    const day = format(new Date(item.created_at), 'MMM dd');
    const existing = acc.find((a: any) => a.day === day);
    if (existing) {
      if (item.event_type === 'page_view') existing.views += 1;
      if (item.event_type === 'click') existing.clicks += 1;
    } else {
      acc.push({ 
        day, 
        views: item.event_type === 'page_view' ? 1 : 0,
        clicks: item.event_type === 'click' ? 1 : 0
      });
    }
    return acc;
  }, []).reverse();

  return (
    <SidebarProvider defaultOpen>
      <div className="min-h-screen flex w-full bg-background pb-[80px] md:pb-0">
        <div className="hidden md:flex">
          <AppSidebar />
        </div>
        <SidebarInset className="flex-1">
          <header className="sticky top-0 z-20 h-14 items-center gap-3 px-4 sm:px-6 border-b border-white/[0.06] bg-background/80 backdrop-blur-xl flex">
            <SidebarTrigger />
            <div className="text-sm text-[#3DDC97] font-['Samsung_Sharp_Sans',_sans-serif] font-bold">Administration Panel</div>
          </header>

          <main className="tab-stagger p-4 md:p-6 max-w-5xl mx-auto w-full space-y-8">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl text-white flex items-center gap-2.5">
                <span className="liquid-glass h-9 w-9 rounded-2xl inline-flex items-center justify-center shrink-0">
                  <ShieldCheck className="h-4.5 w-4.5 text-[#3DDC97]" />
                </span>
                Admin Control
              </h1>
              <p className="text-muted-foreground text-xs sm:text-sm mt-1">Manage users, telemetry, ad placements, and system reports.</p>
            </div>

            <Tabs value={adminTab} onValueChange={setAdminTab} className="w-full">
              <LayoutGroup id="admin-section-tabs">
                <TabsList className="liquid-glass-dark grid w-full grid-cols-3 sm:grid-cols-5 h-auto max-w-3xl !rounded-full p-1 gap-1 border-0 relative">
                  {[
                    { id: "analytics", label: "Analytics", icon: <LineChartIcon className="h-4 w-4 mr-1.5 shrink-0" /> },
                    { id: "users", label: "Users", icon: <Users className="h-4 w-4 mr-1.5 shrink-0" /> },
                    { id: "bugs", label: "Bugs", icon: <Bug className="h-4 w-4 mr-1.5 shrink-0" /> },
                    { id: "ads", label: "Ads", icon: <Megaphone className="h-4 w-4 mr-1.5 shrink-0" /> },
                    { id: "contact", label: "Contact", icon: <Mail className="h-4 w-4 mr-1.5 shrink-0" />, unread: contactMessages.filter((m: any) => m.status === 'unread').length },
                  ].map((t) => {
                    const isActive = adminTab === t.id;
                    return (
                      <TabsTrigger
                        key={t.id}
                        value={t.id}
                        className="press relative z-10 !rounded-full !bg-transparent data-[state=active]:!bg-transparent data-[state=active]:!shadow-none data-[state=active]:text-[#3DDC97] text-white/65 hover:text-white text-xs sm:text-sm py-2 px-3 justify-center font-semibold"
                      >
                        {isActive && <LiquidGlassPillBean layoutId="adminSectionTabPill" className="-z-10" />}
                        <span className="relative z-10 inline-flex items-center">
                          {t.icon}
                          {t.label}
                          {t.unread ? (
                            <span className="ml-1.5 px-1.5 py-0.5 text-[10px] bg-emerald-500 text-black font-bold rounded-full">
                              {t.unread}
                            </span>
                          ) : null}
                        </span>
                      </TabsTrigger>
                    );
                  })}
                </TabsList>
              </LayoutGroup>

              <TabsContent value="analytics" className="mt-6 space-y-6">
                
                {/* Monthly Users Chart */}
                <div className="rounded-[26px] border border-white/10 bg-[#0c100e] p-5 sm:p-6 shadow-xl">
                  <div className="flex items-center justify-between mb-4 gap-3">
                    <h3 className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-sm sm:text-base text-white">New Users (Monthly)</h3>
                    <LiquidGlassSegmented
                      layoutId="adminUsersChartPill"
                      value={userChartType}
                      onChange={setUserChartType}
                      className="p-0.5"
                      buttonClassName="px-3 py-1 text-xs font-semibold"
                      options={[
                        { id: "bar", label: "Bar" },
                        { id: "line", label: "Line" },
                      ]}
                    />
                  </div>
                  <div className="h-64 w-full">
                      {monthlyUsers.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          {userChartType === 'bar' ? (
                            <BarChart data={monthlyUsers} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                              <defs>
                                <filter id="glowBarAdmin1" x="-20%" y="-20%" width="140%" height="140%">
                                  <feGaussianBlur stdDeviation="3" result="blur" />
                                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                                </filter>
                              </defs>
                              <CartesianGrid strokeDasharray="4 4" stroke="rgba(255,255,255,0.05)" vertical={false} />
                              <XAxis dataKey="month" stroke="rgba(255,255,255,0.4)" fontSize={11} tickLine={false} axisLine={false} dy={10} />
                              <YAxis stroke="rgba(255,255,255,0.4)" fontSize={11} tickLine={false} axisLine={false} dx={-10} />
                              <RTooltip 
                                contentStyle={{ backgroundColor: "rgba(10, 14, 13, 0.72)", backdropFilter: "blur(16px) saturate(190%)", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "16px", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.18), 0 16px 40px rgba(0,0,0,0.65)", color: "white" }} 
                                itemStyle={{ color: "#3DDC97", fontWeight: 500, padding: "2px 0" }}
                                labelStyle={{ color: "rgba(255,255,255,0.6)", marginBottom: "4px", fontSize: "12px", textTransform: "uppercase", letterSpacing: "1px" }}
                                cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                              />
                              <Bar dataKey="users" fill="#3DDC97" radius={[6, 6, 0, 0]} filter="url(#glowBarAdmin1)" />
                            </BarChart>
                          ) : (
                            <LineChart data={monthlyUsers} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                              <defs>
                                <filter id="glowLineAdmin1" x="-20%" y="-20%" width="140%" height="140%">
                                  <feGaussianBlur stdDeviation="3" result="blur" />
                                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                                </filter>
                              </defs>
                              <CartesianGrid strokeDasharray="4 4" stroke="rgba(255,255,255,0.05)" vertical={false} />
                              <XAxis dataKey="month" stroke="rgba(255,255,255,0.4)" fontSize={11} tickLine={false} axisLine={false} dy={10} />
                              <YAxis stroke="rgba(255,255,255,0.4)" fontSize={11} tickLine={false} axisLine={false} dx={-10} />
                              <RTooltip 
                                contentStyle={{ backgroundColor: "rgba(10, 14, 13, 0.72)", backdropFilter: "blur(16px) saturate(190%)", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "16px", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.18), 0 16px 40px rgba(0,0,0,0.65)", color: "white" }} 
                                itemStyle={{ color: "#3DDC97", fontWeight: 500, padding: "2px 0" }}
                                labelStyle={{ color: "rgba(255,255,255,0.6)", marginBottom: "4px", fontSize: "12px", textTransform: "uppercase", letterSpacing: "1px" }}
                                cursor={{ stroke: 'rgba(255,255,255,0.1)', strokeWidth: 1, strokeDasharray: "4 4" }}
                              />
                              <Line type="natural" dataKey="users" name="Users" stroke="#3DDC97" strokeWidth={3} dot={false} activeDot={{ r: 6, strokeWidth: 0, fill: "#3DDC97" }} filter="url(#glowLineAdmin1)" />
                            </LineChart>
                          )}
                        </ResponsiveContainer>
                      ) : (
                      <div className="h-full flex items-center justify-center text-muted-foreground">Not enough data</div>
                    )}
                  </div>
                </div>

                {/* Daily Page Views Chart */}
                <div className="rounded-[26px] border border-white/10 bg-[#0c100e] p-5 sm:p-6 shadow-xl">
                  <div className="flex items-center justify-between mb-4 gap-3">
                    <h3 className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-sm sm:text-base text-white">Site Visitors (Daily)</h3>
                    <LiquidGlassSegmented
                      layoutId="adminVisitorsChartPill"
                      value={visitorChartType}
                      onChange={setVisitorChartType}
                      className="p-0.5"
                      buttonClassName="px-3 py-1 text-xs font-semibold"
                      options={[
                        { id: "bar", label: "Bar" },
                        { id: "line", label: "Line" },
                      ]}
                    />
                  </div>
                  <div className="h-64 w-full">
                      {dailyAnalytics.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          {visitorChartType === 'line' ? (
                            <LineChart data={dailyAnalytics} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                              <defs>
                                <filter id="glowLineAdmin2" x="-20%" y="-20%" width="140%" height="140%">
                                  <feGaussianBlur stdDeviation="3" result="blur" />
                                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                                </filter>
                              </defs>
                              <CartesianGrid strokeDasharray="4 4" stroke="rgba(255,255,255,0.05)" vertical={false} />
                              <XAxis dataKey="day" stroke="rgba(255,255,255,0.4)" fontSize={11} tickLine={false} axisLine={false} dy={10} />
                              <YAxis stroke="rgba(255,255,255,0.4)" fontSize={11} tickLine={false} axisLine={false} dx={-10} />
                              <RTooltip 
                                contentStyle={{ backgroundColor: "rgba(10, 14, 13, 0.72)", backdropFilter: "blur(16px) saturate(190%)", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "16px", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.18), 0 16px 40px rgba(0,0,0,0.65)", color: "white" }} 
                                itemStyle={{ color: "#7CC4FF", fontWeight: 500, padding: "2px 0" }}
                                labelStyle={{ color: "rgba(255,255,255,0.6)", marginBottom: "4px", fontSize: "12px", textTransform: "uppercase", letterSpacing: "1px" }}
                                cursor={{ stroke: 'rgba(255,255,255,0.1)', strokeWidth: 1, strokeDasharray: "4 4" }}
                              />
                              <Line type="natural" dataKey="views" name="Page Views" stroke="#7CC4FF" strokeWidth={3} dot={false} activeDot={{ r: 6, strokeWidth: 0, fill: "#7CC4FF" }} filter="url(#glowLineAdmin2)" />
                            </LineChart>
                          ) : (
                            <BarChart data={dailyAnalytics} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                              <defs>
                                <filter id="glowBarAdmin2" x="-20%" y="-20%" width="140%" height="140%">
                                  <feGaussianBlur stdDeviation="3" result="blur" />
                                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                                </filter>
                              </defs>
                              <CartesianGrid strokeDasharray="4 4" stroke="rgba(255,255,255,0.05)" vertical={false} />
                              <XAxis dataKey="day" stroke="rgba(255,255,255,0.4)" fontSize={11} tickLine={false} axisLine={false} dy={10} />
                              <YAxis stroke="rgba(255,255,255,0.4)" fontSize={11} tickLine={false} axisLine={false} dx={-10} />
                              <RTooltip 
                                contentStyle={{ backgroundColor: "rgba(10, 14, 13, 0.72)", backdropFilter: "blur(16px) saturate(190%)", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "16px", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.18), 0 16px 40px rgba(0,0,0,0.65)", color: "white" }} 
                                itemStyle={{ color: "#7CC4FF", fontWeight: 500, padding: "2px 0" }}
                                labelStyle={{ color: "rgba(255,255,255,0.6)", marginBottom: "4px", fontSize: "12px", textTransform: "uppercase", letterSpacing: "1px" }}
                                cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                              />
                              <Bar dataKey="views" fill="#7CC4FF" radius={[6, 6, 0, 0]} filter="url(#glowBarAdmin2)" />
                            </BarChart>
                          )}
                        </ResponsiveContainer>
                      ) : (
                      <div className="h-full flex items-center justify-center text-muted-foreground">Not enough data</div>
                    )}
                  </div>
                </div>

              </TabsContent>

              <TabsContent value="users" className="mt-6 space-y-4">
                <div className="rounded-[26px] border border-white/10 bg-[#0c100e] overflow-hidden shadow-xl">
                  <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between">
                    <h3 className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white flex items-center gap-2.5">
                      <span className="liquid-glass h-8 w-8 rounded-xl inline-flex items-center justify-center shrink-0">
                        <Users className="h-4 w-4 text-[#3DDC97]" />
                      </span>
                      Registered Users
                    </h3>
                    <span className="liquid-glass px-3 py-1 rounded-full text-xs font-mono text-[#3DDC97]">
                      {users?.length || 0}
                    </span>
                  </div>
                  <div className="divide-y divide-white/[0.06]">
                    {usersLoading ? (
                      <div className="p-8 text-center text-muted-foreground">Loading users...</div>
                    ) : users?.length === 0 ? (
                      <div className="p-8 text-center text-muted-foreground">No users found.</div>
                    ) : (
                      users?.map(u => (
                        <div key={u.id} className="px-5 py-3.5 flex items-center gap-4 hover:bg-white/[0.03] transition-colors cursor-pointer group" onClick={() => setSelectedUser(u)}>
                          <Avatar className="h-10 w-10 border border-white/15">
                            <AvatarImage src={u.avatar_url} />
                            <AvatarFallback>{u.display_name?.charAt(0) || "U"}</AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-white truncate">{u.display_name || "Unknown"}</div>
                            <div className="text-xs text-white/55 truncate">{u.email}</div>
                          </div>
                          <div className="liquid-glass px-2.5 py-1 rounded-full text-[11px] text-white/70 hidden sm:block">
                            Joined {format(new Date(u.created_at), "MMM d, yyyy")}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="bugs" className="mt-6 space-y-4">
                <div className="rounded-[26px] border border-white/10 bg-[#0c100e] overflow-hidden shadow-xl">
                  <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between">
                    <h3 className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white flex items-center gap-2.5">
                      <span className="liquid-glass h-8 w-8 rounded-xl inline-flex items-center justify-center shrink-0">
                        <Bug className="h-4 w-4 text-[#3DDC97]" />
                      </span>
                      Bug Reports
                    </h3>
                    <span className="liquid-glass px-3 py-1 rounded-full text-xs font-mono text-[#3DDC97]">
                      {bugReports?.length || 0}
                    </span>
                  </div>
                  <div className="divide-y divide-white/[0.06]">
                    {bugsError ? (
                      <div className="p-8 text-center text-red-400">Error: {(bugsError as any).message}</div>
                    ) : bugsLoading ? (
                      <div className="p-8 text-center text-muted-foreground">Loading bug reports...</div>
                    ) : bugReports?.length === 0 ? (
                      <div className="p-10 text-center text-muted-foreground text-sm">No bug reports.</div>
                    ) : (
                      bugReports?.map((bug: any) => (
                        <div key={bug.id} className="p-4 sm:p-6 flex flex-col gap-3.5 hover:bg-white/[0.025] transition-colors">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex items-center gap-3">
                              <Avatar className="h-8 w-8 border border-white/15">
                                <AvatarImage src={bug.profiles?.avatar_url} />
                                <AvatarFallback>{bug.profiles?.display_name?.charAt(0) || "U"}</AvatarFallback>
                              </Avatar>
                              <div>
                                <div className="font-medium text-sm text-white">{bug.profiles?.display_name || "Unknown User"}</div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {bug.status === 'resolved' ? (
                                <span className="liquid-glass inline-flex items-center gap-1.5 text-xs font-medium text-[#3DDC97] px-3 py-1 rounded-full">
                                  <CheckCircle className="h-3 w-3" /> Resolved
                                </span>
                              ) : (
                                <span className="liquid-glass inline-flex items-center gap-1.5 text-xs font-medium text-orange-400 px-3 py-1 rounded-full">
                                  <Clock className="h-3 w-3" /> New
                                </span>
                              )}
                            </div>
                          </div>
                          
                          <div className="bg-white/[0.025] rounded-[18px] p-4 border border-white/10 text-sm text-white/90 whitespace-pre-wrap">
                            {bug.message}
                          </div>
                          
                          {bug.logs && (
                            <details className="text-xs text-muted-foreground">
                              <summary className="cursor-pointer hover:text-white mb-2">View Console Logs attached</summary>
                              <pre className="bg-black/60 p-4 rounded-[18px] overflow-x-auto border border-white/10 max-h-60 mt-2">
                                {bug.logs}
                              </pre>
                            </details>
                          )}

                          <div className="flex items-center justify-between mt-1">
                            <div className="text-xs text-white/50">
                              Reported on {format(new Date(bug.created_at), "MMM d, yyyy h:mm a")}
                            </div>
                            {bug.status !== 'resolved' && (
                              <Button size="sm" variant="ghost" className="liquid-glass press text-xs h-8 px-3.5 rounded-full text-[#3DDC97] hover:text-[#3DDC97] border-0 bg-transparent hover:bg-transparent" onClick={() => resolveBug(bug.id)}>
                                Mark as Resolved
                              </Button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </TabsContent>

              {/* ADS & MONETIZATION TAB */}
              <TabsContent value="ads" className="mt-6 space-y-6">
                <div className="rounded-[26px] border border-white/10 bg-[#0c100e] p-5 sm:p-6 space-y-6 shadow-xl">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/[0.07]">
                    <div>
                      <h2 className="text-lg sm:text-xl font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white flex items-center gap-2.5">
                        <span className="liquid-glass h-8 w-8 rounded-xl inline-flex items-center justify-center shrink-0">
                          <Megaphone className="h-4 w-4 text-[#3DDC97]" />
                        </span>
                        Ad Placements & Monetization
                      </h2>
                      <p className="text-xs text-muted-foreground mt-1">
                        Configure promotional spaces across specific app regions. Changes update in real-time.
                      </p>
                    </div>
                    <Button onClick={handleSaveAd} className="press bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-xs flex items-center gap-2 rounded-full px-5 h-9 self-start md:self-auto">
                      <Save className="h-4 w-4" /> Save Ad Placement
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Controls Column */}
                    <div className="space-y-5">
                      <div className="space-y-2">
                        <Label className="text-xs font-semibold text-[#3DDC97] uppercase tracking-wider px-1">Target Region / Slot</Label>
                        <Select value={selectedPlacementId} onValueChange={handleSelectPlacement}>
                          <SelectTrigger className="rounded-full bg-white/[0.04] border-white/10 text-white h-10 px-4 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="liquid-glass-dropdown border-white/10 text-white !rounded-[22px] p-1.5">
                            {DEFAULT_AD_SLOTS.map(slot => (
                              <SelectItem key={slot.id} value={slot.id} className="rounded-xl text-xs">
                                {slot.title} ({slot.page})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="p-4 rounded-[20px] bg-white/[0.025] border border-white/10 flex items-center justify-between">
                        <div>
                          <h4 className="text-sm font-medium text-white">Enable Ad Slot</h4>
                          <p className="text-xs text-white/55">Toggle visibility of this ad slot in the target tab.</p>
                        </div>
                        <Switch 
                          checked={editingSlot.enabled} 
                          onCheckedChange={(c) => setEditingSlot(s => ({ ...s, enabled: c }))} 
                        />
                      </div>

                      <div className="space-y-2">
                        <Label className="text-xs font-semibold text-white/70 px-1 block">Ad Format / Type</Label>
                        <LiquidGlassSegmented
                          layoutId="adminAdFormatPill"
                          value={editingSlot.type}
                          onChange={(t) => setEditingSlot(s => ({ ...s, type: t }))}
                          fullWidthButtons
                          className="w-full flex"
                          buttonClassName="py-2 text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold"
                          options={[
                            { id: "image", label: "Image + Link", icon: <ImageIcon className="h-3.5 w-3.5" /> },
                            { id: "html", label: "Custom HTML", icon: <Code className="h-3.5 w-3.5" /> },
                          ]}
                        />
                      </div>

                      {editingSlot.type === "image" ? (
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <Label className="text-xs text-white/70 px-1">Image Banner URL</Label>
                            <Input 
                              value={editingSlot.imageUrl || ""} 
                              onChange={(e) => setEditingSlot(s => ({ ...s, imageUrl: e.target.value }))}
                              placeholder="https://example.com/banner.jpg"
                              className="rounded-full bg-white/[0.04] border-white/10 text-white h-10 px-4 text-xs"
                            />
                          </div>

                          <div className="space-y-2">
                            <Label className="text-xs text-white/70 px-1">Destination Link URL (Target)</Label>
                            <Input 
                              value={editingSlot.targetUrl || ""} 
                              onChange={(e) => setEditingSlot(s => ({ ...s, targetUrl: e.target.value }))}
                              placeholder="https://sponsor.com"
                              className="rounded-full bg-white/[0.04] border-white/10 text-white h-10 px-4 text-xs"
                            />
                          </div>

                          <div className="space-y-2">
                            <Label className="text-xs text-white/70 px-1">Badge Text (e.g. SPONSORED, AD, FEATURED)</Label>
                            <Input 
                              value={editingSlot.badgeText || "SPONSORED"} 
                              onChange={(e) => setEditingSlot(s => ({ ...s, badgeText: e.target.value }))}
                              placeholder="SPONSORED"
                              className="rounded-full bg-white/[0.04] border-white/10 text-white h-10 px-4 text-xs uppercase"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <Label className="text-xs text-white/70 px-1">Custom HTML & CSS Code</Label>
                          <Textarea 
                            value={editingSlot.customCode || ""} 
                            onChange={(e) => setEditingSlot(s => ({ ...s, customCode: e.target.value }))}
                            placeholder="<div style='padding: 20px;'>Your custom ad HTML...</div>"
                            rows={8}
                            className="bg-white/[0.04] border-white/10 rounded-[20px] font-mono text-xs text-[#3DDC97] p-4"
                          />
                          <p className="text-[11px] text-white/50 px-1">
                            You can write standard HTML elements with inline CSS styles for full customization.
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Preview Column */}
                    <div className="space-y-3">
                      <Label className="text-xs font-semibold text-[#3DDC97] uppercase tracking-wider flex items-center gap-1.5 px-1">
                        <Eye className="h-4 w-4" /> Live Interactive Preview
                      </Label>
                      <div className="p-6 rounded-[22px] border border-dashed border-white/15 bg-white/[0.02] flex flex-col justify-center min-h-[300px]">
                        {!editingSlot.enabled ? (
                          <div className="text-center py-12 text-muted-foreground text-sm">
                            <div className="liquid-glass h-12 w-12 rounded-2xl mx-auto mb-3 flex items-center justify-center">
                              <Megaphone className="h-5 w-5 text-white/40" />
                            </div>
                            This ad slot is currently disabled.
                          </div>
                        ) : editingSlot.type === "image" ? (
                          <div className="relative group w-full overflow-hidden rounded-[20px] border border-white/10 bg-white/[0.03]">
                            <div className="liquid-glass absolute top-3 left-3 z-10 flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold text-[#3DDC97] uppercase tracking-wider">
                              <Megaphone className="w-3 h-3" />
                              {editingSlot.badgeText || "SPONSORED"}
                            </div>
                            {editingSlot.targetUrl && (
                              <div className="liquid-glass absolute top-3 right-3 z-10 p-1.5 rounded-full text-white/80">
                                <Globe className="w-3.5 h-3.5" />
                              </div>
                            )}
                            <img 
                              src={editingSlot.imageUrl || "https://images.unsplash.com/photo-1551836022-d5d88e9218df?q=80&w=1200&auto=format&fit=crop"} 
                              alt="Ad Preview" 
                              className="w-full h-40 object-cover"
                            />
                          </div>
                        ) : (
                          <div 
                            className="w-full overflow-hidden rounded-xl" 
                            dangerouslySetInnerHTML={{ __html: editingSlot.customCode || "<div className='p-4 text-center text-muted-foreground'>No code entered</div>" }} 
                          />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* Contact Messages Tab */}
              <TabsContent value="contact" className="mt-6 space-y-6">
                <div className="rounded-[26px] border border-white/10 bg-[#0c100e] p-4 sm:p-6 space-y-6 shadow-xl">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-lg text-white flex items-center gap-2.5">
                        <span className="liquid-glass h-8 w-8 rounded-xl inline-flex items-center justify-center shrink-0">
                          <Mail className="h-4 w-4 text-[#3DDC97]" />
                        </span>
                        User Contact Inquiries
                      </h3>
                      <p className="text-muted-foreground text-xs mt-1">
                        Responses submitted via the public Contact Us form.
                      </p>
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <div className="relative flex-1 sm:w-64">
                        <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder="Search name, email, message..."
                          value={contactSearch}
                          onChange={(e) => setContactSearch(e.target.value)}
                          className="pl-10 rounded-full bg-white/[0.04] border-white/10 text-xs h-9"
                        />
                      </div>
                      <Select value={contactFilterStatus} onValueChange={setContactFilterStatus}>
                        <SelectTrigger className="w-36 rounded-full bg-white/[0.04] border-white/10 text-xs h-9 px-3.5">
                          <SelectValue placeholder="Status" />
                        </SelectTrigger>
                        <SelectContent className="liquid-glass-dropdown border-white/10 text-white text-xs !rounded-[22px] p-1.5">
                          <SelectItem value="all" className="rounded-xl">All Messages</SelectItem>
                          <SelectItem value="unread" className="rounded-xl">Unread Only</SelectItem>
                          <SelectItem value="read" className="rounded-xl">Read</SelectItem>
                          <SelectItem value="archived" className="rounded-xl">Archived</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {contactLoading ? (
                    <div className="py-12 text-center text-muted-foreground text-sm">
                      Loading contact messages...
                    </div>
                  ) : (
                    (() => {
                      const filtered = contactMessages.filter((msg: any) => {
                        const matchesStatus =
                          contactFilterStatus === "all"
                            ? true
                            : msg.status === contactFilterStatus;
                        const query = contactSearch.toLowerCase().trim();
                        const matchesSearch =
                          !query ||
                          msg.name?.toLowerCase().includes(query) ||
                          msg.email?.toLowerCase().includes(query) ||
                          msg.subject?.toLowerCase().includes(query) ||
                          msg.message?.toLowerCase().includes(query);
                        return matchesStatus && matchesSearch;
                      });

                      if (filtered.length === 0) {
                        return (
                          <div className="py-12 text-center border border-dashed border-white/10 rounded-[22px]">
                            <div className="liquid-glass h-12 w-12 rounded-2xl mx-auto mb-3 flex items-center justify-center">
                              <MessageSquare className="h-5 w-5 text-white/40" />
                            </div>
                            <p className="text-sm font-medium text-white">No contact messages found</p>
                            <p className="text-xs text-white/55 mt-1">
                              {contactSearch || contactFilterStatus !== "all"
                                ? "Try adjusting your search or status filter."
                                : "Submissions from the contact form will appear here."}
                            </p>
                          </div>
                        );
                      }

                      return (
                        <div className="space-y-3">
                          {filtered.map((msg: any) => (
                            <div
                              key={msg.id}
                              className={`p-4 rounded-[20px] border transition-all ${
                                msg.status === "unread"
                                  ? "bg-white/[0.04] border-[#3DDC97]/35 shadow-lg"
                                  : "bg-white/[0.02] border-white/10 hover:border-white/20"
                              }`}
                            >
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-semibold text-white text-sm">{msg.name}</span>
                                  <a
                                    href={`mailto:${msg.email}`}
                                    className="text-xs text-[#3DDC97] hover:underline flex items-center gap-1"
                                  >
                                    <Mail className="h-3 w-3" /> {msg.email}
                                  </a>
                                  {msg.status === "unread" && (
                                    <span className="liquid-glass px-2.5 py-0.5 text-[10px] font-bold text-[#3DDC97] rounded-full">
                                      NEW UNREAD
                                    </span>
                                  )}
                                  {msg.status === "archived" && (
                                    <span className="liquid-glass px-2.5 py-0.5 text-[10px] font-medium text-purple-300 rounded-full">
                                      ARCHIVED
                                    </span>
                                  )}
                                </div>
                                <span className="text-[11px] text-white/50 shrink-0">
                                  {msg.created_at ? format(new Date(msg.created_at), "MMM d, yyyy h:mm a") : "Recently"}
                                </span>
                              </div>

                              <div className="mb-3">
                                <div className="text-xs font-medium text-white/90 mb-1">
                                  Subject: <span className="text-[#3DDC97]">{msg.subject || "General Inquiry"}</span>
                                </div>
                                <p className="text-xs text-white/60 line-clamp-2 leading-relaxed">
                                  {msg.message}
                                </p>
                              </div>

                              <div className="flex items-center justify-between pt-2.5 border-t border-white/[0.06] gap-2 flex-wrap">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedContactMsg(msg);
                                    if (msg.status === "unread") {
                                      updateContactStatus(msg.id, "read");
                                    }
                                  }}
                                  className="liquid-glass press h-7 text-xs text-[#3DDC97] hover:text-[#3DDC97] rounded-full px-3 border-0 bg-transparent hover:bg-transparent"
                                >
                                  <Eye className="h-3.5 w-3.5 mr-1" /> Read Full Message
                                </Button>

                                <div className="flex items-center gap-1.5">
                                  <a
                                    href={`mailto:${msg.email}?subject=Re: ${encodeURIComponent(msg.subject || "Inquiry")}`}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="liquid-glass press h-7 text-xs text-white/75 hover:text-white rounded-full px-3 border-0 bg-transparent hover:bg-transparent"
                                    >
                                      <Reply className="h-3.5 w-3.5 mr-1" /> Reply
                                    </Button>
                                  </a>

                                  {msg.status === "unread" ? (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => updateContactStatus(msg.id, "read")}
                                      className="liquid-glass press h-7 text-xs text-white/75 hover:text-white rounded-full px-3 border-0 bg-transparent hover:bg-transparent"
                                    >
                                      Mark Read
                                    </Button>
                                  ) : (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => updateContactStatus(msg.id, "unread")}
                                      className="liquid-glass press h-7 text-xs text-white/75 hover:text-white rounded-full px-3 border-0 bg-transparent hover:bg-transparent"
                                    >
                                      Mark Unread
                                    </Button>
                                  )}

                                  {msg.status !== "archived" && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => updateContactStatus(msg.id, "archived")}
                                      className="liquid-glass press h-7 text-xs text-purple-300 hover:text-purple-200 rounded-full px-3 border-0 bg-transparent hover:bg-transparent"
                                    >
                                      Archive
                                    </Button>
                                  )}

                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => deleteContactMessage(msg.id)}
                                    className="liquid-glass press h-7 w-7 p-0 text-rose-400 hover:text-rose-300 rounded-full border-0 bg-transparent hover:bg-transparent"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      );
                    })()
                  )}
                </div>
              </TabsContent>
            </Tabs>

            {/* Contact Message View Dialog */}
            <Dialog open={!!selectedContactMsg} onOpenChange={(open) => !open && setSelectedContactMsg(null)}>
              <DialogContent className="liquid-glass-dropdown border-white/10 text-white max-w-lg !rounded-[26px] p-6 shadow-2xl">
                <DialogHeader>
                  <DialogTitle className="text-white text-lg font-['Samsung_Sharp_Sans',_sans-serif] font-bold flex items-center justify-between gap-2">
                    <span>Contact Inquiry Details</span>
                    {selectedContactMsg?.status === "unread" ? (
                      <span className="liquid-glass text-[10px] text-[#3DDC97] px-2.5 py-0.5 rounded-full font-bold">UNREAD</span>
                    ) : (
                      <span className="liquid-glass text-[10px] text-white/70 px-2.5 py-0.5 rounded-full font-medium capitalize">{selectedContactMsg?.status}</span>
                    )}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-white/60">
                    Submitted on {selectedContactMsg?.created_at ? format(new Date(selectedContactMsg.created_at), "PPP p") : "Unknown date"}
                  </DialogDescription>
                </DialogHeader>

                {selectedContactMsg && (
                  <div className="space-y-4 pt-2">
                    <div className="grid grid-cols-2 gap-3 p-3.5 rounded-[18px] bg-white/[0.03] border border-white/10 text-xs">
                      <div>
                        <div className="text-white/55">Sender Name</div>
                        <div className="font-semibold text-white mt-0.5">{selectedContactMsg.name}</div>
                      </div>
                      <div>
                        <div className="text-white/55">Sender Email</div>
                        <a href={`mailto:${selectedContactMsg.email}`} className="font-semibold text-[#3DDC97] hover:underline mt-0.5 block truncate">
                          {selectedContactMsg.email}
                        </a>
                      </div>
                      <div className="col-span-2 pt-2 border-t border-white/[0.06]">
                        <div className="text-white/55">Subject / Topic</div>
                        <div className="font-medium text-white mt-0.5">{selectedContactMsg.subject || "General Inquiry"}</div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-xs text-white/60 font-medium px-1">Message:</div>
                      <div className="p-4 rounded-[18px] bg-white/[0.03] border border-white/10 text-xs text-white leading-relaxed whitespace-pre-wrap max-h-60 overflow-y-auto">
                        {selectedContactMsg.message}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-4 border-t border-white/10">
                      <a
                        href={`mailto:${selectedContactMsg.email}?subject=Re: ${encodeURIComponent(selectedContactMsg.subject || "Inquiry")}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Button className="press bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-xs h-9 rounded-full px-4">
                          <Reply className="h-3.5 w-3.5 mr-1.5" /> Reply via Email
                        </Button>
                      </a>
                      <Button
                        variant="ghost"
                        onClick={() => setSelectedContactMsg(null)}
                        className="liquid-glass press border-0 bg-transparent hover:bg-transparent text-white text-xs h-9 rounded-full px-4"
                      >
                        Close
                      </Button>
                    </div>
                  </div>
                )}
              </DialogContent>
            </Dialog>
            
          </main>
          
          <Dialog open={!!selectedUser} onOpenChange={(open) => !open && setSelectedUser(null)}>
            <DialogContent className="liquid-glass-dropdown border-white/10 text-white max-w-md !rounded-[26px]">
              <DialogHeader>
                <DialogTitle className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold">User Profile</DialogTitle>
                <DialogDescription className="text-white/60 text-xs">Details and onboarding responses for {selectedUser?.display_name || 'Unknown'}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 pt-3">
                <div className="flex items-center gap-4">
                  <Avatar className="h-16 w-16 border border-white/15">
                    <AvatarImage src={selectedUser?.avatar_url} />
                    <AvatarFallback>{selectedUser?.display_name?.charAt(0) || "U"}</AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="font-medium text-lg text-white">{selectedUser?.display_name || 'Unknown User'}</h3>
                    <p className="text-sm text-white/60">{selectedUser?.email}</p>
                    <p className="text-xs text-white/50 mt-1">Joined: {selectedUser?.created_at ? format(new Date(selectedUser.created_at), "PPP") : "Unknown"}</p>
                  </div>
                </div>
                
                <div className="pt-4 border-t border-white/10">
                  <h4 className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold uppercase tracking-wider mb-3 text-[#3DDC97]">Onboarding Responses</h4>
                  {onboardingLoading ? (
                    <div className="text-sm text-muted-foreground">Loading onboarding data...</div>
                  ) : selectedUserOnboarding?.noData ? (
                    <div className="text-sm text-muted-foreground">No onboarding data available for this user.</div>
                  ) : (
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <div className="text-white/55 text-xs">Workspace Type</div>
                        <div className="font-medium text-[#3DDC97] capitalize">{selectedUserOnboarding?.workspace_type || selectedUserOnboarding?.purpose || "Not provided"}</div>
                      </div>
                      <div>
                        <div className="text-white/55 text-xs">Industry</div>
                        <div className="font-medium">{selectedUserOnboarding?.industry || "Not provided"}</div>
                      </div>
                      <div>
                        <div className="text-white/55 text-xs">Business / Company</div>
                        <div className="font-medium">{selectedUserOnboarding?.business_name || selectedUserOnboarding?.company_name || "Not provided"}</div>
                      </div>
                      <div>
                        <div className="text-white/55 text-xs">Company Size</div>
                        <div className="font-medium">{selectedUserOnboarding?.company_size || "Not provided"}</div>
                      </div>
                      <div>
                        <div className="text-white/55 text-xs">Country</div>
                        <div className="font-medium">{selectedUserOnboarding?.country || "Not provided"}</div>
                      </div>
                      <div>
                        <div className="text-white/55 text-xs">Current Workflow</div>
                        <div className="font-medium uppercase">{selectedUserOnboarding?.current_workflow || "Not provided"}</div>
                      </div>
                      <div className="col-span-2">
                        <div className="text-white/55 text-xs mb-1.5">Primary Goals</div>
                        <div className="flex flex-wrap gap-1.5">
                          {Array.isArray(selectedUserOnboarding?.primary_goals) && selectedUserOnboarding.primary_goals.length > 0 ? (
                            selectedUserOnboarding.primary_goals.map((g: string) => (
                              <span key={g} className="liquid-glass px-2.5 py-0.5 rounded-full text-[10px] font-medium text-white">
                                {g.replace(/_/g, ' ')}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-muted-foreground">None specified</span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </SidebarInset>
        <MobileBottomNav />
      </div>
    </SidebarProvider>
  );
}
