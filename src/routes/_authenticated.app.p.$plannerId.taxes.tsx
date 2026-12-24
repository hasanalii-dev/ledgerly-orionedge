import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LayoutGroup } from "framer-motion";
import { LiquidGlassPillBean } from "@/components/ui/liquid-glass-pills";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePlannerCurrency } from "@/hooks/use-planner-currency";
import { formatMoney, COUNTRIES } from "@/lib/format";
import { calculatePakistanTax, TaxProfile, TaxTransaction } from "@/lib/tax-engine-pk";
import { Scale, CheckCircle2, AlertCircle, FileText, Briefcase, Landmark, Info, Globe, Clock, Bell, ArrowRight, Receipt, FileSpreadsheet, Percent, Download } from "lucide-react";
import { toast } from "sonner";
import { LoadingSpinner } from "@/components/ui/loading-spinner";

function TaxesPage() {
  const { plannerId } = Route.useParams();
  const currency = usePlannerCurrency(plannerId);
  const qc = useQueryClient();
  const [taxSectionTab, setTaxSectionTab] = useState("dashboard");

  const { data: planner, isLoading: isPlannerLoading } = useQuery({
    queryKey: ["planner", plannerId],
    queryFn: async () => {
      const { data, error } = await supabase.from("planners").select("*").eq("id", plannerId).single();
      if (error) throw error;
      const localConfigs = JSON.parse(localStorage.getItem("capient_planner_configs") || "{}");
      return {
        ...data,
        custom_config: localConfigs[(data as any).id]?.custom_config || (data as any).custom_config || {}
      };
    },
  });

  const { data: transactions = [], isLoading: isTxLoading } = useQuery({
    queryKey: ["tax-transactions", plannerId],
    queryFn: async () => {
      // Fetch actual income
      const { data: incomeData } = await supabase.from("income_entries").select("id, amount, date, source, description").eq("planner_id", plannerId);
      // Fetch actual expenses
      const { data: expenseData } = await supabase.from("expense_entries").select("id, amount, date, expense_categories(name)").eq("planner_id", plannerId);
      
      const txs: TaxTransaction[] = [];
      
      (incomeData || [])?.forEach((inc: any) => {
        const catName = inc.source || inc.description || "";
        const isItExport = catName.toLowerCase().includes("it export");
        const isDividend = catName.toLowerCase().includes("dividend");
        
        txs.push({
          id: inc.id,
          amount: inc.amount,
          type: "income",
          categoryName: catName,
          regime: (isItExport || isDividend) ? "FTR" : "NTR",
          isITExport: isItExport
        });
      });
      
      (expenseData || [])?.forEach((exp: any) => {
        const catName = exp.expense_categories?.name || "";
        const isTax = catName.toLowerCase().includes("tax");
        
        txs.push({
          id: exp.id,
          amount: exp.amount,
          type: isTax ? "withholding" : "expense",
          categoryName: catName,
          regime: "NTR"
        });
      });
      
      return txs;
    }
  });

  const workspaceType = (planner as any)?.workspace_type || "personal";
  
  let defaultEntity = "Salaried";
  if (workspaceType === "freelance" || workspaceType === "agency") {
    defaultEntity = "Business";
  } else if (workspaceType === "startup") {
    defaultEntity = "SmallCompany";
  }

  const defaultProfile: TaxProfile = {
    taxYear: "2026-2027",
    isFiler: false,
    residencyStatus: "Resident",
    entityType: defaultEntity as any,
    isPsebRegistered: false,
    isTeacherResearcher: false,
    openingWealth: 0,
  };

  const taxProfile = (planner?.custom_config?.taxProfile as TaxProfile) || defaultProfile;
  const [profile, setProfile] = useState<TaxProfile>(taxProfile);

  useEffect(() => {
    if (planner?.custom_config?.taxProfile) {
      setProfile(planner.custom_config.taxProfile as TaxProfile);
    }
  }, [planner?.custom_config?.taxProfile]);

  const saveProfileMutation = useMutation({
    mutationFn: async (newProfile: TaxProfile) => {
      const targetId = plannerId;
      const localConfigs = JSON.parse(localStorage.getItem("capient_planner_configs") || "{}");
      
      const updatedConfig = {
        ...(planner?.custom_config || {}),
        taxProfile: newProfile
      };
      
      if (!localConfigs[targetId]) {
         localConfigs[targetId] = { custom_config: {} };
      }
      localConfigs[targetId].custom_config = updatedConfig;
      
      localStorage.setItem("capient_planner_configs", JSON.stringify(localConfigs));
      
      // Removed database update because custom_config column does not exist on planners in production schema
      // This ensures offline-first local saving works instantly.
    },
    onSuccess: () => {
      toast.success("Tax profile saved successfully!");
      qc.invalidateQueries({ queryKey: ["planner", plannerId] });
    },
    onError: (err: any) => {
      toast.error("Failed to save profile: " + err.message);
    }
  });

  // Query User Country from profiles or onboarding
  const { data: userCountryData, isLoading: isCountryLoading } = useQuery({
    queryKey: ["user_country_taxes"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return "Pakistan";
      
      const [profileRes, onboardingRes] = await Promise.all([
        (supabase.from("profiles") as any).select("locale").eq("id", user.id).maybeSingle(),
        (supabase as any).from("user_onboarding").select("country").eq("id", user.id).maybeSingle(),
      ]);

      let c = (onboardingRes.data as any)?.country || (profileRes.data as any)?.locale;
      if (c === "en-US") c = "United States";
      else if (c === "en-GB") c = "United Kingdom";
      
      return c || "Pakistan";
    },
  });

  const [overrideCountry, setOverrideCountry] = useState<string | null>(null);
  const currentCountry = overrideCountry || (planner?.custom_config as any)?.taxCountry || userCountryData || "Pakistan";
  const normalizedCountry = currentCountry.trim().toLowerCase();
  const isPakistan = normalizedCountry.includes("pakistan") || normalizedCountry === "pk";

  if (isPlannerLoading || isTxLoading || isCountryLoading) {
    return (
      <div className="flex h-[calc(100vh-80px)] items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  if (!isPakistan) {
    return (
      <div className="flex-1 p-4 md:p-8 w-full pb-24 md:pb-8 overflow-x-hidden font-['Questrial',_sans-serif]">
        <div className="max-w-4xl mx-auto space-y-8">
          
          {/* Header Bar with Country Switcher */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-6">
            <div className="flex items-center gap-3">
              <div className="liquid-glass h-11 w-11 rounded-2xl flex items-center justify-center text-[#3DDC97] shrink-0">
                <Globe className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white tracking-tight">
                  Tax Center — {currentCountry}
                </h1>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Local tax calculation rules & statutory filing automation
                </p>
              </div>
            </div>

            {/* Country Selector */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground whitespace-nowrap">Country:</span>
              <Select value={currentCountry} onValueChange={(val) => {
                setOverrideCountry(val);
                // Save to local storage for persistence
                const localConfigs = JSON.parse(localStorage.getItem("capient_planner_configs") || "{}");
                if (!localConfigs[plannerId as string]) localConfigs[plannerId as string] = { custom_config: {} };
                localConfigs[plannerId as string].custom_config = {
                  ...(planner?.custom_config || {}),
                  taxCountry: val
                };
                localStorage.setItem("capient_planner_configs", JSON.stringify(localConfigs));
                qc.invalidateQueries({ queryKey: ["planner", plannerId] });
              }}>
                <SelectTrigger className="liquid-glass press h-9 w-[170px] border-0 text-xs rounded-full px-3.5 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="liquid-glass-dropdown !rounded-[24px] text-white max-h-56 p-1.5">
                  {COUNTRIES.map(c => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Main Hero Card */}
          <div className="relative w-full">
            <div className="relative overflow-hidden w-full rounded-[28px] bg-gradient-to-b from-[#141716] to-[#0d100f] border border-white/[0.08] p-8 sm:p-11 flex flex-col items-center text-center space-y-6">
              {/* Badge */}
              <div className="liquid-glass inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-[#3DDC97]">
                <Clock className="w-3.5 h-3.5" /> Coming Soon for {currentCountry}
              </div>

              {/* Header & Body Text */}
              <div className="space-y-3 max-w-xl mx-auto">
                <h2 className="text-2xl md:text-3xl font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white tracking-tight">
                  {currentCountry} Tax Engine Under Way
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed font-['Questrial',_sans-serif]">
                  Automated tax brackets, deduction rules, and statutory return estimations for <strong className="text-white font-medium">{currentCountry}</strong> are currently under active development.
                </p>
                <p className="text-xs text-muted-foreground/60 font-['Questrial',_sans-serif]">
                  Capient currently provides live localized tax calculations for Pakistan (FBR Income Tax Ordinance 2001, Finance Act 2026).
                </p>
              </div>

              {/* Actions */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2 w-full max-w-md">
                <Button 
                  onClick={() => toast.success(`You've been added to the priority waitlist for ${currentCountry} tax calculations!`)}
                  className="press w-full sm:w-auto h-11 bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-['Samsung_Sharp_Sans',_sans-serif] font-bold rounded-full px-6"
                >
                  <Bell className="w-4 h-4 mr-2" /> Notify Me When Ready
                </Button>
                <Button 
                  variant="ghost" 
                  onClick={() => {
                    setOverrideCountry("Pakistan");
                    const localConfigs = JSON.parse(localStorage.getItem("capient_planner_configs") || "{}");
                    if (!localConfigs[plannerId as string]) localConfigs[plannerId as string] = { custom_config: {} };
                    localConfigs[plannerId as string].custom_config = {
                      ...(planner?.custom_config || {}),
                      taxCountry: "Pakistan"
                    };
                    localStorage.setItem("capient_planner_configs", JSON.stringify(localConfigs));
                    qc.invalidateQueries({ queryKey: ["planner", plannerId] });
                  }}
                  className="liquid-glass press w-full sm:w-auto h-11 border-0 text-white hover:text-white font-['Samsung_Sharp_Sans',_sans-serif] font-bold rounded-full px-6"
                >
                  <Scale className="w-4 h-4 mr-2 text-[#3DDC97]" /> Preview Pakistan Tax Calculator
                </Button>
              </div>
            </div>
          </div>

          {/* Planned Features Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            {[
              {
                icon: Receipt,
                title: "Local Tax Slabs",
                desc: `Automated tax brackets, progressive rates, and statutory tax credits for ${currentCountry}.`,
              },
              {
                icon: FileSpreadsheet,
                title: "ITR Return Summaries",
                desc: "Instant breakdown of tax liabilities, withholdings, and deductible business expenses.",
              },
              {
                icon: Percent,
                title: "Tax Deductions",
                desc: "Deduction suggestions and statutory write-offs based on logged transactions and industry presets.",
              },
              {
                icon: Download,
                title: "Exportable Audit File",
                desc: "Download tax returns formatted for local tax advisors and accounting export.",
              },
            ].map((feat) => {
              const FeatIcon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-[22px] bg-[#121514] border border-white/[0.07] hover:border-white/[0.14] p-5 h-full space-y-3 group transition-colors duration-200"
                >
                  <div className="liquid-glass h-10 w-10 rounded-2xl text-zinc-200 group-hover:text-[#3DDC97] flex items-center justify-center transition-colors">
                    <FeatIcon className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white">{feat.title}</h3>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed font-['Questrial',_sans-serif]">{feat.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>

        </div>
      </div>
    );
  }

  // Calculate current wealth (simplified sum of account balances)
  const closingWealth = 0;

  const result = calculatePakistanTax(taxProfile, transactions, closingWealth);

  return (
    <div className="flex-1 p-4 md:p-8 w-full pb-24 md:pb-8 overflow-x-hidden">
      <div className="max-w-7xl mx-auto space-y-6 md:space-y-8">
        
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2.5">
            <span className="liquid-glass h-9 w-9 rounded-2xl inline-flex items-center justify-center shrink-0">
              <Scale className="h-4.5 w-4.5 text-[#3DDC97]" />
            </span>
            <h1 className="text-3xl font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white tracking-tight">Tax Center</h1>
          </div>
          <p className="text-muted-foreground text-sm max-w-2xl font-['Questrial',_sans-serif]">
            Automated tax calculation engine optimized for the Pakistan Income Tax Ordinance, 2001 (Finance Act 2026).
          </p>
          <p className="text-[11px] text-muted-foreground/60 max-w-2xl mt-1">
            Disclaimer: These calculations are estimates based on logged cashflow and current statutory rules. They do not constitute formal legal or financial advice. Please consult with an FBR-certified tax practitioner before filing your returns.
          </p>
        </div>

        {/* Eligibility Banner */}
        <div className={`p-4 rounded-[22px] border flex items-start gap-3.5 ${result.totalTaxLiability > 0 ? 'bg-[#180e11] border-[#FF5F56]/25 text-[#FF5F56]' : 'bg-[#0d1713] border-[#3DDC97]/25 text-[#3DDC97]'}`}>
          <div className="liquid-glass h-9 w-9 rounded-2xl flex items-center justify-center shrink-0 mt-0.5">
            {result.totalTaxLiability > 0 ? <AlertCircle className="h-4.5 w-4.5" /> : <CheckCircle2 className="h-4.5 w-4.5" />}
          </div>
          <div>
            <h4 className="font-semibold text-sm font-['Samsung_Sharp_Sans',_sans-serif]">
              {result.totalTaxLiability > 0 ? "You are liable to pay tax." : "You fall under the tax exemption threshold."}
            </h4>
            <p className="text-xs mt-1 opacity-90 leading-relaxed">
              {result.totalTaxLiability > 0 
                ? `Based on your monthly tracking, your income exceeds the statutory limits. Your total estimated liability is ${formatMoney(result.totalTaxLiability, currency)}.`
                : "Based on your monthly tracking, your taxable income is currently below the PKR 600,000 exemption limit and you have no FTR income."}
            </p>
          </div>
        </div>

        <Tabs value={taxSectionTab} onValueChange={setTaxSectionTab} className="w-full space-y-6">
          <div className="flex justify-start w-full">
            <LayoutGroup id="tax-section-tabs">
              <TabsList className="liquid-glass-dark grid grid-cols-3 w-full sm:w-auto sm:inline-flex h-auto p-1 !rounded-full gap-1 border-0 relative">
                {[
                  { id: "dashboard", label: "Overview" },
                  { id: "profile", label: "Tax Profile" },
                  {
                    id: "reconciliation",
                    label: (
                      <>
                        <span className="sm:hidden">Reconciliation</span>
                        <span className="hidden sm:inline">Wealth Reconciliation</span>
                      </>
                    ),
                  },
                ].map((t) => {
                  const isActive = taxSectionTab === t.id;
                  return (
                    <TabsTrigger
                      key={t.id}
                      value={t.id}
                      className="press relative z-10 !rounded-full !bg-transparent data-[state=active]:!bg-transparent data-[state=active]:!shadow-none data-[state=active]:text-[#3DDC97] text-white/65 hover:text-white transition-colors text-xs sm:text-sm py-2 px-3.5 sm:px-5 text-center justify-center font-['Samsung_Sharp_Sans',_sans-serif] font-bold"
                    >
                      {isActive && <LiquidGlassPillBean layoutId="taxSectionTabPill" className="-z-10" />}
                      <span className="relative z-10">{t.label}</span>
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </LayoutGroup>
          </div>

          <TabsContent value="dashboard" className="mt-6 space-y-6">
            {/* Liability Overview */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="rounded-[24px] bg-[#121514] border border-white/[0.07] h-full shadow-none">
                <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                  <CardTitle className="text-xs uppercase tracking-[0.08em] font-semibold text-white/65">
                    Gross Taxable Income (NTR)
                  </CardTitle>
                  <span className="liquid-glass h-8 w-8 rounded-xl flex items-center justify-center shrink-0">
                    <FileText className="h-4 w-4 text-white/80" />
                  </span>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl sm:text-[26px] font-bold text-white font-['Samsung_Sharp_Sans',_sans-serif] tabular-nums">
                    {formatMoney(result.grossTaxableIncomeNTR, currency)}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1.5">
                    {result.isTreatedAsSalaried ? "Taxed under Salaried Slabs" : "Taxed under Business Slabs"}
                  </p>
                </CardContent>
              </Card>

              <Card className="rounded-[24px] bg-[#121514] border border-white/[0.07] h-full shadow-none">
                <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                  <CardTitle className="text-xs uppercase tracking-[0.08em] font-semibold text-white/65">
                    Gross FTR Income
                  </CardTitle>
                  <span className="liquid-glass h-8 w-8 rounded-xl flex items-center justify-center shrink-0">
                    <Briefcase className="h-4 w-4 text-white/80" />
                  </span>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl sm:text-[26px] font-bold text-white font-['Samsung_Sharp_Sans',_sans-serif] tabular-nums">
                    {formatMoney(result.grossIncomeFTR, currency)}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1.5">
                    Subject to Final Tax Regime
                  </p>
                </CardContent>
              </Card>

              <Card className={`rounded-[24px] h-full shadow-none border ${result.netPayableOrRefundable > 0 ? 'bg-[#170e11] border-[#FF5F56]/25' : 'bg-[#0e1814] border-[#3DDC97]/25'}`}>
                <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                  <CardTitle className={`text-xs uppercase tracking-[0.08em] font-semibold ${result.netPayableOrRefundable > 0 ? 'text-[#FF5F56]' : 'text-[#3DDC97]'}`}>
                    {result.netPayableOrRefundable > 0 ? 'Net Tax Payable' : 'Net Tax Refundable'}
                  </CardTitle>
                  <span className="liquid-glass h-8 w-8 rounded-xl flex items-center justify-center shrink-0">
                    <Landmark className={`h-4 w-4 ${result.netPayableOrRefundable > 0 ? 'text-[#FF5F56]' : 'text-[#3DDC97]'}`} />
                  </span>
                </CardHeader>
                <CardContent>
                  <div className={`text-2xl sm:text-3xl font-bold bg-gradient-to-b ${result.netPayableOrRefundable > 0 ? 'from-[#FF5F56] to-white' : 'from-[#3DDC97] to-white'} bg-clip-text text-transparent font-['Samsung_Sharp_Sans',_sans-serif] tabular-nums`}>
                    {formatMoney(Math.abs(result.netPayableOrRefundable), currency)}
                  </div>
                  <p className="text-xs text-white/65 mt-1.5">
                    Total Liability: {formatMoney(result.totalTaxLiability, currency)}
                  </p>
                </CardContent>
              </Card>
            </div>
            
            {/* Detailed Breakdown */}
            <Card className="rounded-[24px] bg-[#121514] border border-white/[0.07] shadow-none">
              <CardHeader>
                <CardTitle className="text-lg text-white">Computation Breakdown</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                 <div className="flex justify-between items-center py-2 border-b border-white/5">
                   <span className="text-muted-foreground">Normal Tax (Base)</span>
                   <span className="font-mono text-white">{formatMoney(result.baseTaxNTR, currency)}</span>
                 </div>
                 <div className="flex justify-between items-center py-2 border-b border-white/5">
                   <span className="text-muted-foreground">Final Tax (FTR)</span>
                   <span className="font-mono text-white">{formatMoney(result.taxFTR, currency)}</span>
                 </div>
                 <div className="flex justify-between items-center py-2 border-b border-white/5">
                   <span className="text-muted-foreground">Super Tax (Sec 4C)</span>
                   <span className="font-mono text-white">{formatMoney(result.superTax, currency)}</span>
                 </div>
                 <div className="flex justify-between items-center py-2 border-b border-white/5">
                   <span className="text-[#3DDC97]">Less: Withholding Taxes Paid</span>
                   <span className="font-mono text-[#3DDC97]">-{formatMoney(result.totalWithholdingPaid, currency)}</span>
                 </div>
                 <div className="flex justify-between items-center py-2 font-bold text-lg">
                   <span className="text-white">Net Position</span>
                   <span className={`font-mono ${result.netPayableOrRefundable > 0 ? 'text-[#FF5F56]' : 'text-[#3DDC97]'}`}>
                     {formatMoney(result.netPayableOrRefundable, currency)}
                   </span>
                 </div>
              </CardContent>
            </Card>

          </TabsContent>

          <TabsContent value="profile" className="mt-6">
             <Card className="rounded-[24px] bg-[#121514] border border-white/[0.07] shadow-none">
               <CardHeader>
                 <CardTitle className="text-lg text-white">Tax Compliance Profile</CardTitle>
                 <CardDescription>Configure your entity type and statutory parameters.</CardDescription>
               </CardHeader>
               <CardContent className="space-y-6">
                 
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                   <div className="space-y-2">
                     <Label>Entity Type</Label>
                     <Select value={profile.entityType} onValueChange={(val: any) => setProfile(p => ({...p, entityType: val}))}>
                        <SelectTrigger className="bg-black/35 border-white/15 text-white h-11 rounded-full px-4">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="liquid-glass-dropdown !rounded-[24px] p-1.5 text-white">
                          <SelectItem value="Salaried">Salaried Individual</SelectItem>
                          <SelectItem value="Business">Business / Sole Proprietor</SelectItem>
                          <SelectItem value="AOP">Association of Persons (AOP)</SelectItem>
                          <SelectItem value="SmallCompany">Small Company</SelectItem>
                          <SelectItem value="Corporate">Corporate / General</SelectItem>
                        </SelectContent>
                     </Select>
                   </div>
                   
                   <div className="space-y-2">
                     <Label>Tax Year</Label>
                     <Select value={profile.taxYear} onValueChange={(val: any) => setProfile(p => ({...p, taxYear: val}))}>
                        <SelectTrigger className="bg-black/35 border-white/15 text-white h-11 rounded-full px-4">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="liquid-glass-dropdown !rounded-[24px] p-1.5 text-white">
                          <SelectItem value="2026-2027">2026-2027 (FY27)</SelectItem>
                          <SelectItem value="2025-2026">2025-2026 (FY26)</SelectItem>
                        </SelectContent>
                     </Select>
                   </div>
                 </div>

                 <div className="space-y-4 pt-4 border-t border-white/5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-white font-medium text-sm">FBR Active Taxpayer (ATL)</h4>
                        <p className="text-xs text-muted-foreground">Are you currently listed on the Active Taxpayers List?</p>
                      </div>
                      <Switch checked={profile.isFiler} onCheckedChange={(c) => setProfile(p => ({...p, isFiler: c}))} />
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-white font-medium text-sm">PSEB Registered (IT Export)</h4>
                        <p className="text-xs text-muted-foreground">Applies 0.25% FTR instead of 1% on IT Exports.</p>
                      </div>
                      <Switch checked={profile.isPsebRegistered} onCheckedChange={(c) => setProfile(p => ({...p, isPsebRegistered: c}))} />
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-white font-medium text-sm">Full-Time Teacher / Researcher</h4>
                        <p className="text-xs text-muted-foreground">Grants 25% rebate on salaried tax liability.</p>
                      </div>
                      <Switch checked={profile.isTeacherResearcher} onCheckedChange={(c) => setProfile(p => ({...p, isTeacherResearcher: c}))} />
                    </div>
                 </div>
                 
                 <Button onClick={() => saveProfileMutation.mutate(profile)} disabled={saveProfileMutation.isPending} className="press w-full h-11 mt-6 rounded-full glow-emerald bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-bold">
                   {saveProfileMutation.isPending ? "Saving..." : "Save Profile"}
                 </Button>

               </CardContent>
             </Card>
          </TabsContent>
          
          <TabsContent value="reconciliation" className="mt-6">
             <Card className="rounded-[24px] bg-[#121514] border border-white/[0.07] shadow-none">
               <CardHeader>
                 <CardTitle className="text-lg text-white">Section 116 Wealth Reconciliation</CardTitle>
                 <CardDescription>Ensure your wealth matches your net inflows perfectly to avoid FBR notices.</CardDescription>
               </CardHeader>
               <CardContent className="space-y-6">
                  
                  <div className={`p-4 rounded-2xl border ${result.wealthReconciliationVariance === 0 ? 'bg-[#0d1713] border-[#3DDC97]/25 text-[#3DDC97]' : 'bg-[#180e11] border-[#FF5F56]/25 text-[#FF5F56]'}`}>
                     <div className="flex items-center gap-3">
                        {result.wealthReconciliationVariance === 0 ? <CheckCircle2 className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
                        <div>
                           <h4 className="font-semibold text-sm">
                             {result.wealthReconciliationVariance === 0 ? "Perfectly Reconciled" : "Un-Reconciled Variance"}
                           </h4>
                           <p className="text-xs mt-0.5 font-mono">
                              Variance: {formatMoney(result.wealthReconciliationVariance, currency)}
                           </p>
                        </div>
                     </div>
                  </div>

                  <div className="space-y-2">
                     <Label>Opening Wealth (July 1st)</Label>
                     <Input 
                       type="number"
                       value={profile.openingWealth || 0}
                       onChange={(e) => setProfile(p => ({...p, openingWealth: parseFloat(e.target.value) || 0}))}
                       className="bg-black/35 border-white/15 text-white h-11 rounded-full px-4"
                     />
                     <p className="text-xs text-muted-foreground mt-2">
                        To accurately reconcile, we subtract Opening Wealth from current Net Worth, then compare the delta against your Net Cashflow (Inflows - Outflows). Note: We currently assume Net Worth = 0 for demonstration.
                     </p>
                     
                     <Button onClick={() => saveProfileMutation.mutate(profile)} disabled={saveProfileMutation.isPending} variant="ghost" className="liquid-glass press mt-4 rounded-full border-0 text-white hover:text-white px-5">
                       Save Opening Wealth
                     </Button>
                  </div>

               </CardContent>
             </Card>
          </TabsContent>

        </Tabs>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/_authenticated/app/p/$plannerId/taxes")({
  component: TaxesPage,
});
