import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatMoney, formatDate } from "@/lib/format";
import { FileText, Download, Printer, ShieldCheck, CheckCircle2, ChevronDown } from "lucide-react";
import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import { format } from "date-fns";

const ACCENT_COLORS = [
  { name: "Capient Emerald", hex: "#3DDC97" },
  { name: "Ocean Blue", hex: "#0ea5e9" },
  { name: "Royal Purple", hex: "#8b5cf6" },
  { name: "Rose Crimson", hex: "#f43f5e" },
  { name: "Monochrome Dark", hex: "#0f172a" },
];

export interface ReportPdfData {
  plannerName: string;
  userAvatar?: string | null;
  periodLabel: string;
  fromDate: Date;
  toDate: Date;
  currency: string;
  totalIncome: number;
  totalExpenses: number;
  net: number;
  savingsRate: number;
  monthlyData: Array<{ label: string; income: number; expenses: number }>;
  topCategories: Array<{ name: string; color?: string; amount: number; percentage: number }>;
  topClients: Array<{ name: string; amount: number; percentage: number }>;
  transactions: Array<{
    date: string;
    kind: "income" | "expense";
    description?: string;
    categoryOrClient?: string;
    amount: number;
  }>;
}

export function ReportPdfGenerator({
  data,
  isOpen,
  onOpenChange,
}: {
  data: ReportPdfData;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [reportTitle, setReportTitle] = useState("Financial Performance & Ledger Report");
  const [preparedBy, setPreparedBy] = useState(data.plannerName || "Capient Workspace");
  const [notes, setNotes] = useState("This statement is a consolidated record of verified incomes, expenses, and net profit margins.");
  const [accentColor, setAccentColor] = useState(ACCENT_COLORS[0].hex);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showMobileOptions, setShowMobileOptions] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  const handleDownloadPdf = async () => {
    if (!printRef.current) return;
    try {
      setIsGenerating(true);
      const dataUrl = await toPng(printRef.current, {
        quality: 0.98,
        pixelRatio: 2,
        cacheBust: true,
      });

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      const pdfWidth = 210;
      const pdfHeight = 297;
      
      pdf.addImage(dataUrl, "PNG", 0, 0, pdfWidth, pdfHeight);
      pdf.save(`Capient-Report-${format(new Date(), "yyyy-MM-dd")}.pdf`);
      onOpenChange(false);
    } catch (err) {
      console.error("PDF generation failed:", err);
      alert("PDF download encountered an issue. You can also use the 'Print / Save PDF' option.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePrint = () => {
    if (!printRef.current) return;
    const printContent = printRef.current.outerHTML;
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) return;

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${reportTitle} - ${data.plannerName}</title>
          <link rel="preconnect" href="https://fonts.googleapis.com">
          <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
          <link href="https://fonts.googleapis.com/css2?family=Questrial&display=swap" rel="stylesheet">
          <style>
            @font-face {
              font-family: 'Samsung Sharp Sans';
              src: url('/fonts/samsungsharpsans.otf') format('opentype');
              font-weight: 400;
            }
            @font-face {
              font-family: 'Samsung Sharp Sans';
              src: url('/fonts/samsungsharpsans-medium.otf') format('opentype');
              font-weight: 500;
            }
            @font-face {
              font-family: 'Samsung Sharp Sans';
              src: url('/fonts/samsungsharpsans-bold.otf') format('opentype');
              font-weight: 700;
            }
            @font-face {
              font-family: 'Questrial';
              src: url('/fonts/Questrial-Regular.ttf') format('truetype');
              font-weight: 400;
            }
            @page { size: A4 portrait; margin: 0; }
            body { 
              margin: 0; 
              padding: 0; 
              background: white; 
              -webkit-print-color-adjust: exact; 
              print-color-adjust: exact; 
              font-family: 'Questrial', 'Samsung Sharp Sans', sans-serif;
            }
          </style>
        </head>
        <body>
          ${printContent}
        </body>
      </html>
    `);
    doc.close();

    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => document.body.removeChild(iframe), 1000);
      onOpenChange(false);
    }, 500);
  };

  const maxMonthlyVal = Math.max(1, ...data.monthlyData.map(m => Math.max(m.income, m.expenses)));

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] sm:max-w-[500px] md:max-w-[1240px] md:h-[90vh] bg-[#0c100e] border-white/10 text-white overflow-hidden flex flex-col p-0 rounded-2xl shadow-2xl">
        
        {/* ========================================================================= */}
        {/* 1. MOBILE-OPTIMIZED SLEEK VIEW (Visible on Mobile & Small Screens)        */}
        {/* ========================================================================= */}
        <div className="md:hidden flex flex-col p-5 space-y-4 max-h-[85vh] overflow-y-auto font-sans">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#3DDC97]/15 border border-[#3DDC97]/30 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4 text-[#3DDC97]" />
              </div>
              <div>
                <DialogTitle className="font-display text-base font-bold text-white">
                  Export Report PDF
                </DialogTitle>
                <p className="text-[11px] text-muted-foreground font-['Questrial']">
                  Formatted A4 financial statement with charts & ledger
                </p>
              </div>
            </div>

            {/* Mobile User Avatar */}
            {data.userAvatar ? (
              <div className="w-9 h-9 rounded-full border border-white/20 overflow-hidden bg-white/5 shrink-0">
                <img src={data.userAvatar} alt="Avatar" className="w-full h-full object-cover" crossOrigin="anonymous" />
              </div>
            ) : (
              <div className="w-9 h-9 rounded-full border border-[#3DDC97]/40 bg-[#3DDC97]/15 text-[#3DDC97] flex items-center justify-center text-xs font-bold shrink-0 font-['Samsung_Sharp_Sans']">
                {(data.plannerName || "U").charAt(0).toUpperCase()}
              </div>
            )}
          </div>

          {/* Quick Summary Card */}
          <div className="p-4 rounded-xl bg-[#131815] border border-white/5 space-y-3">
            <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground font-['Samsung_Sharp_Sans']">Workspace</span>
                <div className="text-xs font-semibold text-white mt-0.5">{data.plannerName}</div>
              </div>
              <div className="text-right">
                <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground font-['Samsung_Sharp_Sans']">Period</span>
                <div className="text-xs font-semibold text-[#3DDC97] mt-0.5">{data.periodLabel}</div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center pt-0.5">
              <div className="p-2 rounded-lg bg-white/[0.02]">
                <div className="text-[9px] uppercase font-bold text-[#3DDC97] font-['Samsung_Sharp_Sans']">Earned</div>
                <div className="text-xs font-bold text-white mt-0.5 font-['Samsung_Sharp_Sans']">{formatMoney(data.totalIncome, data.currency, true)}</div>
              </div>
              <div className="p-2 rounded-lg bg-white/[0.02]">
                <div className="text-[9px] uppercase font-bold text-[#FF3366] font-['Samsung_Sharp_Sans']">Spent</div>
                <div className="text-xs font-bold text-white mt-0.5 font-['Samsung_Sharp_Sans']">{formatMoney(data.totalExpenses, data.currency, true)}</div>
              </div>
              <div className="p-2 rounded-lg bg-white/[0.02]">
                <div className="text-[9px] uppercase font-bold text-muted-foreground font-['Samsung_Sharp_Sans']">Net</div>
                <div className={`text-xs font-bold mt-0.5 font-['Samsung_Sharp_Sans'] ${data.net >= 0 ? 'text-[#3DDC97]' : 'text-[#FF3366]'}`}>
                  {formatMoney(data.net, data.currency, true)}
                </div>
              </div>
            </div>
          </div>

          {/* Collapsible Options Toggle */}
          <div>
            <button
              onClick={() => setShowMobileOptions(!showMobileOptions)}
              className="text-xs font-medium text-white/70 hover:text-white flex items-center justify-between w-full py-1.5 cursor-pointer font-['Questrial']"
            >
              <span>Customize title & notes</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showMobileOptions ? 'rotate-180' : ''}`} />
            </button>

            {showMobileOptions && (
              <div className="space-y-3 pt-2">
                <div>
                  <label className="text-[11px] text-muted-foreground font-['Questrial']">Report Title</label>
                  <Input
                    value={reportTitle}
                    onChange={(e) => setReportTitle(e.target.value)}
                    className="bg-[#181e1a] border-white/10 text-white h-8 text-xs mt-1 font-['Questrial']"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-muted-foreground font-['Questrial']">Prepared For / Workspace</label>
                  <Input
                    value={preparedBy}
                    onChange={(e) => setPreparedBy(e.target.value)}
                    className="bg-[#181e1a] border-white/10 text-white h-8 text-xs mt-1 font-['Questrial']"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Mobile Action Buttons */}
          <div className="pt-2 space-y-2">
            <Button
              onClick={handleDownloadPdf}
              disabled={isGenerating}
              className="w-full bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-semibold text-xs h-10 rounded-xl gap-2 shadow-[0_0_15px_rgba(61,220,151,0.3)] cursor-pointer font-['Samsung_Sharp_Sans']"
            >
              <Download className="w-4 h-4" />
              {isGenerating ? "Rendering Document..." : "Download PDF Report"}
            </Button>

            <Button
              variant="outline"
              onClick={handlePrint}
              className="w-full bg-white/5 hover:bg-white/10 text-white text-xs h-10 rounded-xl gap-2 border-white/10 cursor-pointer font-['Questrial']"
            >
              <Printer className="w-4 h-4" /> Print / Save as PDF
            </Button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 2. DESKTOP RICH DUAL-PANE VIEW (Visible on Tablet & Desktop >= md)         */}
        {/* ========================================================================= */}
        <div className="hidden md:flex flex-col h-full overflow-hidden font-sans">
          {/* Header */}
          <DialogHeader className="p-4 sm:p-5 border-b border-white/10 shrink-0 bg-[#0e1311] flex flex-row items-center justify-between">
            <DialogTitle className="font-display text-base sm:text-lg font-bold flex items-center gap-2.5 text-white">
              <div className="w-8 h-8 rounded-lg bg-[#3DDC97]/15 border border-[#3DDC97]/30 flex items-center justify-center">
                <FileText className="w-4 h-4 text-[#3DDC97]" />
              </div>
              <span>Export Financial Statement (PDF)</span>
            </DialogTitle>

            <div className="flex items-center gap-2 pr-6">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrint}
                className="bg-white/5 border-white/10 hover:bg-white/10 text-white text-xs h-8 rounded-lg gap-1.5 cursor-pointer font-['Questrial']"
              >
                <Printer className="w-3.5 h-3.5" /> Print / Save PDF
              </Button>
              <Button
                size="sm"
                onClick={handleDownloadPdf}
                disabled={isGenerating}
                className="bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-semibold text-xs h-8 rounded-lg gap-1.5 shadow-[0_0_12px_rgba(61,220,151,0.3)] cursor-pointer font-['Samsung_Sharp_Sans']"
              >
                <Download className="w-3.5 h-3.5" /> {isGenerating ? "Rendering..." : "Download PDF"}
              </Button>
            </div>
          </DialogHeader>

          {/* Dual-Pane Body */}
          <div className="flex-1 overflow-hidden flex h-full">
            {/* Left Settings Sidebar */}
            <div className="w-[300px] shrink-0 p-5 overflow-y-auto border-r border-white/10 space-y-4 bg-[#0a0f0d]">
              <h3 className="text-xs font-bold text-white/80 uppercase tracking-widest border-b border-white/10 pb-2 font-['Samsung_Sharp_Sans']">
                Report Settings
              </h3>
              
              <div>
                <label className="text-xs text-white/60 font-medium font-['Questrial']">Report Title</label>
                <Input
                  value={reportTitle}
                  onChange={(e) => setReportTitle(e.target.value)}
                  className="bg-[#111614] border-white/10 text-white mt-1 h-8 text-xs font-['Questrial']"
                />
              </div>

              <div>
                <label className="text-xs text-white/60 font-medium font-['Questrial']">Workspace / Prepared For</label>
                <Input
                  value={preparedBy}
                  onChange={(e) => setPreparedBy(e.target.value)}
                  className="bg-[#111614] border-white/10 text-white mt-1 h-8 text-xs font-['Questrial']"
                />
              </div>

              <div>
                <label className="text-xs text-white/60 font-medium font-['Questrial']">Theme Accent Color</label>
                <div className="flex items-center gap-2 mt-2">
                  {ACCENT_COLORS.map(c => (
                    <button
                      key={c.hex}
                      onClick={() => setAccentColor(c.hex)}
                      className={`w-6 h-6 rounded-full border-2 transition-all ${accentColor === c.hex ? 'border-white scale-110 shadow-md' : 'border-transparent opacity-80 hover:opacity-100'}`}
                      style={{ backgroundColor: c.hex }}
                      title={c.name}
                    />
                  ))}
                  <input
                    type="color"
                    value={accentColor}
                    onChange={e => setAccentColor(e.target.value)}
                    className="w-6 h-6 rounded-full cursor-pointer bg-transparent border-0 p-0 ml-1"
                    title="Custom Color"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-white/60 font-medium font-['Questrial']">Executive Summary Note</label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  className="bg-[#111614] border-white/10 text-white mt-1 text-xs resize-none font-['Questrial']"
                  placeholder="Optional summary note..."
                />
              </div>

              <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5 space-y-1.5 font-['Questrial']">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#3DDC97] font-['Samsung_Sharp_Sans']">
                  <ShieldCheck className="w-3.5 h-3.5" /> High-Resolution A4 Export
                </div>
                <p className="text-[11px] text-white/50 leading-relaxed font-light">
                  Standard A4 layout with user profile identity & verified ledger.
                </p>
              </div>
            </div>

            {/* Right Live Document Preview Panel */}
            <div className="flex-1 bg-[#050807] p-6 overflow-x-auto overflow-y-auto">
              <div className="w-[740px] mx-auto shadow-2xl rounded-sm overflow-hidden bg-white text-slate-900 my-2">
                
                {/* Visual Preview Container */}
                <div
                  style={{
                    width: "100%",
                    minHeight: "1050px",
                    padding: "36px 40px",
                    boxSizing: "border-box",
                    backgroundColor: "#ffffff",
                    color: "#0f172a",
                    fontFamily: "'Questrial', 'Samsung Sharp Sans', -apple-system, sans-serif",
                  }}
                >
                  {/* Header with light-logo.png and User Avatar */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "1.5px solid #e2e8f0", paddingBottom: "18px", marginBottom: "20px" }}>
                    <div>
                      <img
                        src="/light-logo.png"
                        alt="Capient"
                        style={{ height: "26px", width: "auto", objectFit: "contain", display: "block", marginBottom: "8px" }}
                        crossOrigin="anonymous"
                      />
                      <h1 style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: "19px", fontWeight: "700", color: "#0f172a", margin: "2px 0", letterSpacing: "-0.5px" }}>
                        {reportTitle}
                      </h1>
                      <div style={{ fontSize: "12px", color: "#64748b", fontWeight: "400", fontFamily: "'Questrial', sans-serif" }}>
                        Workspace: <strong style={{ color: "#0f172a", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{preparedBy}</strong>
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "12px", justifyContent: "flex-end" }}>
                      <div style={{ textAlign: "right" }}>
                        <div style={{ display: "inline-block", backgroundColor: "#f1f5f9", padding: "4px 10px", borderRadius: "20px", fontSize: "11px", fontWeight: "700", color: "#334155", marginBottom: "4px", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>
                          {data.periodLabel}
                        </div>
                        <div style={{ fontSize: "11px", color: "#64748b", fontFamily: "'Questrial', sans-serif" }}>
                          Period: {formatDate(data.fromDate)} – {formatDate(data.toDate)}
                        </div>
                        <div style={{ fontSize: "10px", color: "#94a3b8", marginTop: "2px", fontFamily: "'Questrial', sans-serif" }}>
                          Generated: {format(new Date(), "MMM d, yyyy · HH:mm")}
                        </div>
                      </div>

                      {/* User Profile Avatar in Circular Frame */}
                      {data.userAvatar ? (
                        <div style={{ width: "42px", height: "42px", borderRadius: "50%", border: "2px solid #e2e8f0", overflow: "hidden", backgroundColor: "#f8fafc", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 6px rgba(0,0,0,0.06)" }}>
                          <img
                            src={data.userAvatar}
                            alt="User Avatar"
                            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                            crossOrigin="anonymous"
                          />
                        </div>
                      ) : (
                        <div style={{ width: "42px", height: "42px", borderRadius: "50%", border: "2px solid #3DDC97", backgroundColor: "#ecfdf5", color: "#047857", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "700", fontSize: "15px", fontFamily: "'Samsung Sharp Sans', sans-serif", flexShrink: 0 }}>
                          {(data.plannerName || "U").charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Summary KPI Cards */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px", marginBottom: "20px" }}>
                    <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderTop: `3px solid #10b981`, borderRadius: "8px", padding: "10px 12px" }}>
                      <div style={{ fontSize: "10px", fontWeight: "700", textTransform: "uppercase", color: "#059669", fontFamily: "'Samsung Sharp Sans', sans-serif", letterSpacing: "0.5px" }}>Total Earned</div>
                      <div style={{ fontSize: "16px", fontWeight: "700", color: "#0f172a", marginTop: "3px", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{formatMoney(data.totalIncome, data.currency)}</div>
                    </div>
                    <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderTop: `3px solid #ef4444`, borderRadius: "8px", padding: "10px 12px" }}>
                      <div style={{ fontSize: "10px", fontWeight: "700", textTransform: "uppercase", color: "#dc2626", fontFamily: "'Samsung Sharp Sans', sans-serif", letterSpacing: "0.5px" }}>Total Spent</div>
                      <div style={{ fontSize: "16px", fontWeight: "700", color: "#0f172a", marginTop: "3px", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{formatMoney(data.totalExpenses, data.currency)}</div>
                    </div>
                    <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderTop: `3px solid ${data.net >= 0 ? '#10b981' : '#ef4444'}`, borderRadius: "8px", padding: "10px 12px" }}>
                      <div style={{ fontSize: "10px", fontWeight: "700", textTransform: "uppercase", color: data.net >= 0 ? "#059669" : "#dc2626", fontFamily: "'Samsung Sharp Sans', sans-serif", letterSpacing: "0.5px" }}>Net Savings</div>
                      <div style={{ fontSize: "16px", fontWeight: "700", color: data.net >= 0 ? "#059669" : "#dc2626", marginTop: "3px", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{data.net >= 0 ? "+" : ""}{formatMoney(data.net, data.currency)}</div>
                    </div>
                    <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderTop: `3px solid ${accentColor}`, borderRadius: "8px", padding: "10px 12px" }}>
                      <div style={{ fontSize: "10px", fontWeight: "700", textTransform: "uppercase", color: "#475569", fontFamily: "'Samsung Sharp Sans', sans-serif", letterSpacing: "0.5px" }}>Savings Rate</div>
                      <div style={{ fontSize: "16px", fontWeight: "700", color: "#0f172a", marginTop: "3px", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{data.savingsRate.toFixed(1)}%</div>
                    </div>
                  </div>

                  {/* Monthly Trend Chart */}
                  {data.monthlyData.length > 0 && (
                    <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "12px 14px", marginBottom: "20px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                        <div style={{ fontSize: "11px", fontWeight: "700", color: "#0f172a", textTransform: "uppercase", fontFamily: "'Samsung Sharp Sans', sans-serif", letterSpacing: "0.5px" }}>Income vs Spend Trend</div>
                        <div style={{ display: "flex", gap: "10px", fontSize: "10px", fontWeight: "600", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                            <span style={{ width: "8px", height: "8px", borderRadius: "2px", backgroundColor: "#10b981", display: "inline-block" }} /> Earned
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                            <span style={{ width: "8px", height: "8px", borderRadius: "2px", backgroundColor: "#f43f5e", display: "inline-block" }} /> Spent
                          </div>
                        </div>
                      </div>

                      <div style={{ display: "flex", alignItems: "flex-end", height: "100px", gap: "8px", paddingTop: "6px", borderBottom: "1px solid #cbd5e1" }}>
                        {data.monthlyData.slice(-12).map((m, idx) => {
                          const incHeight = Math.max(3, Math.round((m.income / maxMonthlyVal) * 75));
                          const expHeight = Math.max(3, Math.round((m.expenses / maxMonthlyVal) * 75));
                          return (
                            <div key={idx} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", height: "100%", justifyContent: "flex-end" }}>
                              <div style={{ display: "flex", alignItems: "flex-end", gap: "2px", width: "100%", justifyContent: "center" }}>
                                <div style={{ width: "45%", maxWidth: "12px", height: `${incHeight}px`, backgroundColor: "#10b981", borderRadius: "2px 2px 0 0" }} />
                                <div style={{ width: "45%", maxWidth: "12px", height: `${expHeight}px`, backgroundColor: "#f43f5e", borderRadius: "2px 2px 0 0" }} />
                              </div>
                              <div style={{ fontSize: "8.5px", color: "#64748b", fontWeight: "600", marginTop: "3px", whiteSpace: "nowrap", fontFamily: "'Questrial', sans-serif" }}>{m.label}</div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Breakdown Grids */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", marginBottom: "20px" }}>
                    {/* Top Expense Categories */}
                    <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "12px 14px" }}>
                      <div style={{ fontSize: "10.5px", fontWeight: "700", color: "#0f172a", textTransform: "uppercase", marginBottom: "8px", fontFamily: "'Samsung Sharp Sans', sans-serif", letterSpacing: "0.5px" }}>Top Expense Categories</div>
                      {data.topCategories.length === 0 ? (
                        <div style={{ fontSize: "10px", color: "#94a3b8", textAlign: "center", padding: "10px 0", fontFamily: "'Questrial', sans-serif" }}>No expense records</div>
                      ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                          {data.topCategories.slice(0, 4).map((c, i) => (
                            <div key={i}>
                              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", fontWeight: "600", marginBottom: "2px" }}>
                                <span style={{ color: "#334155", fontFamily: "'Questrial', sans-serif" }}>{c.name}</span>
                                <span style={{ color: "#0f172a", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{formatMoney(c.amount, data.currency)} ({c.percentage.toFixed(0)}%)</span>
                              </div>
                              <div style={{ width: "100%", height: "4px", backgroundColor: "#e2e8f0", borderRadius: "2px", overflow: "hidden" }}>
                                <div style={{ width: `${Math.min(100, Math.max(5, c.percentage))}%`, height: "100%", backgroundColor: c.color || "#f43f5e", borderRadius: "2px" }} />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Top Revenue Sources */}
                    <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "12px 14px" }}>
                      <div style={{ fontSize: "10.5px", fontWeight: "700", color: "#0f172a", textTransform: "uppercase", marginBottom: "8px", fontFamily: "'Samsung Sharp Sans', sans-serif", letterSpacing: "0.5px" }}>Top Revenue Sources</div>
                      {data.topClients.length === 0 ? (
                        <div style={{ fontSize: "10px", color: "#94a3b8", textAlign: "center", padding: "10px 0", fontFamily: "'Questrial', sans-serif" }}>No revenue records</div>
                      ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                          {data.topClients.slice(0, 4).map((c, i) => (
                            <div key={i}>
                              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", fontWeight: "600", marginBottom: "2px" }}>
                                <span style={{ color: "#334155", fontFamily: "'Questrial', sans-serif" }}>{c.name}</span>
                                <span style={{ color: "#10b981", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{formatMoney(c.amount, data.currency)} ({c.percentage.toFixed(0)}%)</span>
                              </div>
                              <div style={{ width: "100%", height: "4px", backgroundColor: "#e2e8f0", borderRadius: "2px", overflow: "hidden" }}>
                                <div style={{ width: `${Math.min(100, Math.max(5, c.percentage))}%`, height: "100%", backgroundColor: "#10b981", borderRadius: "2px" }} />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Transaction Ledger Table */}
                  <div style={{ marginBottom: "18px" }}>
                    <div style={{ fontSize: "10.5px", fontWeight: "700", color: "#0f172a", textTransform: "uppercase", marginBottom: "6px", fontFamily: "'Samsung Sharp Sans', sans-serif", letterSpacing: "0.5px" }}>Itemized Activity (Latest 15)</div>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "9.5px" }}>
                      <thead>
                        <tr style={{ backgroundColor: "#f1f5f9", borderBottom: "1.5px solid #cbd5e1" }}>
                          <th style={{ padding: "5px 6px", textAlign: "left", color: "#475569", fontWeight: "700", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>Date</th>
                          <th style={{ padding: "5px 6px", textAlign: "left", color: "#475569", fontWeight: "700", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>Type</th>
                          <th style={{ padding: "5px 6px", textAlign: "left", color: "#475569", fontWeight: "700", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>Description</th>
                          <th style={{ padding: "5px 6px", textAlign: "left", color: "#475569", fontWeight: "700", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>Category / Source</th>
                          <th style={{ padding: "5px 6px", textAlign: "right", color: "#475569", fontWeight: "700", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.transactions.slice(0, 15).map((t, idx) => (
                          <tr key={idx} style={{ borderBottom: "1px solid #f1f5f9", backgroundColor: idx % 2 === 0 ? "#ffffff" : "#fcfcfd" }}>
                            <td style={{ padding: "5px 6px", color: "#64748b", fontFamily: "'Questrial', sans-serif" }}>{formatDate(t.date)}</td>
                            <td style={{ padding: "5px 6px" }}>
                              <span style={{
                                padding: "1px 5px",
                                borderRadius: "3px",
                                fontSize: "9px",
                                fontWeight: "700",
                                fontFamily: "'Samsung Sharp Sans', sans-serif",
                                backgroundColor: t.kind === "income" ? "#ecfdf5" : "#fff1f2",
                                color: t.kind === "income" ? "#047857" : "#be123c",
                              }}>
                                {t.kind === "income" ? "Earned" : "Spent"}
                              </span>
                            </td>
                            <td style={{ padding: "5px 6px", fontWeight: "400", color: "#1e293b", maxWidth: "160px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: "'Questrial', sans-serif" }}>
                              {t.description || "—"}
                            </td>
                            <td style={{ padding: "5px 6px", color: "#475569", fontFamily: "'Questrial', sans-serif" }}>{t.categoryOrClient || "—"}</td>
                            <td style={{ padding: "5px 6px", textAlign: "right", fontWeight: "700", color: t.kind === "income" ? "#047857" : "#be123c", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>
                              {t.kind === "income" ? "+" : "−"}{formatMoney(t.amount, data.currency)}
                            </td>
                          </tr>
                        ))}
                        {data.transactions.length === 0 && (
                          <tr>
                            <td colSpan={5} style={{ padding: "12px", textAlign: "center", color: "#94a3b8", fontFamily: "'Questrial', sans-serif" }}>No ledger transactions</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Notes & Footer */}
                  {notes && (
                    <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "6px", padding: "8px 10px", marginBottom: "14px", fontSize: "9.5px", color: "#64748b", fontStyle: "italic", fontFamily: "'Questrial', sans-serif" }}>
                      <strong>Note:</strong> {notes}
                    </div>
                  )}

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid #e2e8f0", paddingTop: "10px", fontSize: "9px", color: "#94a3b8", fontFamily: "'Questrial', sans-serif" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                      <CheckCircle2 style={{ width: "10px", height: "10px", color: "#10b981" }} />
                      Generated via Capient Financial Platform
                    </div>
                    <div>Page 1 of 1 · Verified Statement</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 3. HIDDEN PRINTABLE CONTAINER FOR HIGH-RES EXPORT RENDERING              */}
        {/* ========================================================================= */}
        <div style={{ position: "absolute", left: "-9999px", top: "-9999px", width: "794px" }}>
          <div
            ref={printRef}
            style={{
              width: "794px",
              minHeight: "1123px",
              padding: "40px 45px",
              boxSizing: "border-box",
              backgroundColor: "#ffffff",
              color: "#0f172a",
              fontFamily: "'Questrial', 'Samsung Sharp Sans', -apple-system, sans-serif",
            }}
          >
            {/* Header with light-logo.png and User Avatar */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "1.5px solid #e2e8f0", paddingBottom: "18px", marginBottom: "22px" }}>
              <div>
                <img
                  src="/light-logo.png"
                  alt="Capient"
                  style={{ height: "28px", width: "auto", objectFit: "contain", display: "block", marginBottom: "8px" }}
                  crossOrigin="anonymous"
                />
                <h1 style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: "19px", fontWeight: "700", color: "#0f172a", margin: "2px 0", letterSpacing: "-0.5px" }}>
                  {reportTitle}
                </h1>
                <div style={{ fontSize: "12px", color: "#64748b", fontWeight: "400", fontFamily: "'Questrial', sans-serif" }}>
                  Workspace: <strong style={{ color: "#0f172a", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{preparedBy}</strong>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "12px", justifyContent: "flex-end" }}>
                <div style={{ textAlign: "right" }}>
                  <div style={{ display: "inline-block", backgroundColor: "#f1f5f9", padding: "4px 10px", borderRadius: "20px", fontSize: "11px", fontWeight: "700", color: "#334155", marginBottom: "6px", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>
                    {data.periodLabel}
                  </div>
                  <div style={{ fontSize: "11px", color: "#64748b", fontFamily: "'Questrial', sans-serif" }}>
                    Period: {formatDate(data.fromDate)} – {formatDate(data.toDate)}
                  </div>
                  <div style={{ fontSize: "10px", color: "#94a3b8", marginTop: "2px", fontFamily: "'Questrial', sans-serif" }}>
                    Generated: {format(new Date(), "MMM d, yyyy · HH:mm")}
                  </div>
                </div>

                {/* User Profile Avatar in Circular Frame */}
                {data.userAvatar ? (
                  <div style={{ width: "44px", height: "44px", borderRadius: "50%", border: "2px solid #e2e8f0", overflow: "hidden", backgroundColor: "#f8fafc", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 6px rgba(0,0,0,0.06)" }}>
                    <img
                      src={data.userAvatar}
                      alt="User Avatar"
                      style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                      crossOrigin="anonymous"
                    />
                  </div>
                ) : (
                  <div style={{ width: "44px", height: "44px", borderRadius: "50%", border: "2px solid #3DDC97", backgroundColor: "#ecfdf5", color: "#047857", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "700", fontSize: "16px", fontFamily: "'Samsung Sharp Sans', sans-serif", flexShrink: 0 }}>
                    {(data.plannerName || "U").charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
            </div>

            {/* KPI Cards */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px", marginBottom: "22px" }}>
              <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderTop: `3px solid #10b981`, borderRadius: "10px", padding: "12px 14px" }}>
                <div style={{ fontSize: "10px", fontWeight: "700", textTransform: "uppercase", color: "#059669", fontFamily: "'Samsung Sharp Sans', sans-serif", letterSpacing: "0.5px" }}>Total Earned</div>
                <div style={{ fontSize: "17px", fontWeight: "700", color: "#0f172a", marginTop: "4px", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{formatMoney(data.totalIncome, data.currency)}</div>
              </div>
              <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderTop: `3px solid #ef4444`, borderRadius: "10px", padding: "12px 14px" }}>
                <div style={{ fontSize: "10px", fontWeight: "700", textTransform: "uppercase", color: "#dc2626", fontFamily: "'Samsung Sharp Sans', sans-serif", letterSpacing: "0.5px" }}>Total Spent</div>
                <div style={{ fontSize: "17px", fontWeight: "700", color: "#0f172a", marginTop: "4px", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{formatMoney(data.totalExpenses, data.currency)}</div>
              </div>
              <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderTop: `3px solid ${data.net >= 0 ? '#10b981' : '#ef4444'}`, borderRadius: "10px", padding: "12px 14px" }}>
                <div style={{ fontSize: "10px", fontWeight: "700", textTransform: "uppercase", color: data.net >= 0 ? "#059669" : "#dc2626", fontFamily: "'Samsung Sharp Sans', sans-serif", letterSpacing: "0.5px" }}>Net Savings</div>
                <div style={{ fontSize: "17px", fontWeight: "700", color: data.net >= 0 ? "#059669" : "#dc2626", marginTop: "4px", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{data.net >= 0 ? "+" : ""}{formatMoney(data.net, data.currency)}</div>
              </div>
              <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderTop: `3px solid ${accentColor}`, borderRadius: "10px", padding: "12px 14px" }}>
                <div style={{ fontSize: "10px", fontWeight: "700", textTransform: "uppercase", color: "#475569", fontFamily: "'Samsung Sharp Sans', sans-serif", letterSpacing: "0.5px" }}>Savings Rate</div>
                <div style={{ fontSize: "17px", fontWeight: "700", color: "#0f172a", marginTop: "4px", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{data.savingsRate.toFixed(1)}%</div>
              </div>
            </div>

            {/* Monthly Trend Chart */}
            {data.monthlyData.length > 0 && (
              <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "14px 16px", marginBottom: "22px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                  <div style={{ fontSize: "11.5px", fontWeight: "700", color: "#0f172a", textTransform: "uppercase", fontFamily: "'Samsung Sharp Sans', sans-serif", letterSpacing: "0.5px" }}>Income vs Spend Trend</div>
                  <div style={{ display: "flex", gap: "12px", fontSize: "10px", fontWeight: "600", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                      <span style={{ width: "8px", height: "8px", borderRadius: "2px", backgroundColor: "#10b981", display: "inline-block" }} /> Earned
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                      <span style={{ width: "8px", height: "8px", borderRadius: "2px", backgroundColor: "#f43f5e", display: "inline-block" }} /> Spent
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "flex-end", height: "110px", gap: "10px", paddingTop: "8px", borderBottom: "1px solid #cbd5e1" }}>
                  {data.monthlyData.slice(-12).map((m, idx) => {
                    const incHeight = Math.max(3, Math.round((m.income / maxMonthlyVal) * 85));
                    const expHeight = Math.max(3, Math.round((m.expenses / maxMonthlyVal) * 85));
                    return (
                      <div key={idx} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", height: "100%", justifyContent: "flex-end" }}>
                        <div style={{ display: "flex", alignItems: "flex-end", gap: "3px", width: "100%", justifyContent: "center" }}>
                          <div style={{ width: "45%", maxWidth: "14px", height: `${incHeight}px`, backgroundColor: "#10b981", borderRadius: "3px 3px 0 0" }} />
                          <div style={{ width: "45%", maxWidth: "14px", height: `${expHeight}px`, backgroundColor: "#f43f5e", borderRadius: "3px 3px 0 0" }} />
                        </div>
                        <div style={{ fontSize: "9px", color: "#64748b", fontWeight: "600", marginTop: "4px", whiteSpace: "nowrap", fontFamily: "'Questrial', sans-serif" }}>{m.label}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Breakdown Matrices */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "22px" }}>
              <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "14px 16px" }}>
                <div style={{ fontSize: "11px", fontWeight: "700", color: "#0f172a", textTransform: "uppercase", marginBottom: "10px", fontFamily: "'Samsung Sharp Sans', sans-serif", letterSpacing: "0.5px" }}>Top Expense Allocations</div>
                {data.topCategories.length === 0 ? (
                  <div style={{ fontSize: "11px", color: "#94a3b8", textAlign: "center", padding: "14px 0", fontFamily: "'Questrial', sans-serif" }}>No expense records</div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {data.topCategories.slice(0, 4).map((c, i) => (
                      <div key={i}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", fontWeight: "600", marginBottom: "2px" }}>
                          <span style={{ color: "#334155", fontFamily: "'Questrial', sans-serif" }}>{c.name}</span>
                          <span style={{ color: "#0f172a", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{formatMoney(c.amount, data.currency)} ({c.percentage.toFixed(0)}%)</span>
                        </div>
                        <div style={{ width: "100%", height: "5px", backgroundColor: "#e2e8f0", borderRadius: "3px", overflow: "hidden" }}>
                          <div style={{ width: `${Math.min(100, Math.max(5, c.percentage))}%`, height: "100%", backgroundColor: c.color || "#f43f5e", borderRadius: "3px" }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "14px 16px" }}>
                <div style={{ fontSize: "11px", fontWeight: "700", color: "#0f172a", textTransform: "uppercase", marginBottom: "10px", fontFamily: "'Samsung Sharp Sans', sans-serif", letterSpacing: "0.5px" }}>Top Revenue Sources</div>
                {data.topClients.length === 0 ? (
                  <div style={{ fontSize: "11px", color: "#94a3b8", textAlign: "center", padding: "14px 0", fontFamily: "'Questrial', sans-serif" }}>No revenue records</div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {data.topClients.slice(0, 4).map((c, i) => (
                      <div key={i}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", fontWeight: "600", marginBottom: "2px" }}>
                          <span style={{ color: "#334155", fontFamily: "'Questrial', sans-serif" }}>{c.name}</span>
                          <span style={{ color: "#10b981", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{formatMoney(c.amount, data.currency)} ({c.percentage.toFixed(0)}%)</span>
                        </div>
                        <div style={{ width: "100%", height: "5px", backgroundColor: "#e2e8f0", borderRadius: "3px", overflow: "hidden" }}>
                          <div style={{ width: `${Math.min(100, Math.max(5, c.percentage))}%`, height: "100%", backgroundColor: "#10b981", borderRadius: "3px" }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Ledger Table */}
            <div style={{ marginBottom: "20px" }}>
              <div style={{ fontSize: "11px", fontWeight: "700", color: "#0f172a", textTransform: "uppercase", marginBottom: "8px", fontFamily: "'Samsung Sharp Sans', sans-serif", letterSpacing: "0.5px" }}>Itemized Transaction Ledger (Latest 15)</div>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "10px" }}>
                <thead>
                  <tr style={{ backgroundColor: "#f1f5f9", borderBottom: "1.5px solid #cbd5e1" }}>
                    <th style={{ padding: "6px 8px", textAlign: "left", color: "#475569", fontWeight: "700", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>Date</th>
                    <th style={{ padding: "6px 8px", textAlign: "left", color: "#475569", fontWeight: "700", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>Type</th>
                    <th style={{ padding: "6px 8px", textAlign: "left", color: "#475569", fontWeight: "700", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>Description</th>
                    <th style={{ padding: "6px 8px", textAlign: "left", color: "#475569", fontWeight: "700", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>Category / Source</th>
                    <th style={{ padding: "6px 8px", textAlign: "right", color: "#475569", fontWeight: "700", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {data.transactions.slice(0, 15).map((t, idx) => (
                    <tr key={idx} style={{ borderBottom: "1px solid #f1f5f9", backgroundColor: idx % 2 === 0 ? "#ffffff" : "#fcfcfd" }}>
                      <td style={{ padding: "6px 8px", color: "#64748b", fontFamily: "'Questrial', sans-serif" }}>{formatDate(t.date)}</td>
                      <td style={{ padding: "6px 8px" }}>
                        <span style={{
                          padding: "2px 6px",
                          borderRadius: "4px",
                          fontSize: "9.5px",
                          fontWeight: "700",
                          fontFamily: "'Samsung Sharp Sans', sans-serif",
                          backgroundColor: t.kind === "income" ? "#ecfdf5" : "#fff1f2",
                          color: t.kind === "income" ? "#047857" : "#be123c",
                        }}>
                          {t.kind === "income" ? "Earned" : "Spent"}
                        </span>
                      </td>
                      <td style={{ padding: "6px 8px", fontWeight: "400", color: "#1e293b", maxWidth: "160px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: "'Questrial', sans-serif" }}>
                        {t.description || "—"}
                      </td>
                      <td style={{ padding: "6px 8px", color: "#475569", fontFamily: "'Questrial', sans-serif" }}>{t.categoryOrClient || "—"}</td>
                      <td style={{ padding: "6px 8px", textAlign: "right", fontWeight: "700", color: t.kind === "income" ? "#047857" : "#be123c", fontFamily: "'Samsung Sharp Sans', sans-serif" }}>
                        {t.kind === "income" ? "+" : "−"}{formatMoney(t.amount, data.currency)}
                      </td>
                    </tr>
                  ))}
                  {data.transactions.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ padding: "16px", textAlign: "center", color: "#94a3b8", fontFamily: "'Questrial', sans-serif" }}>No ledger transactions in selected period</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Notes & Footer */}
            {notes && (
              <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "10px 12px", marginBottom: "16px", fontSize: "10px", color: "#64748b", fontStyle: "italic", fontFamily: "'Questrial', sans-serif" }}>
                <strong>Note:</strong> {notes}
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid #e2e8f0", paddingTop: "12px", fontSize: "9.5px", color: "#94a3b8", fontFamily: "'Questrial', sans-serif" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                <CheckCircle2 style={{ width: "11px", height: "11px", color: "#10b981" }} />
                Generated via Capient Financial Platform
              </div>
              <div>Page 1 of 1 · Verified Statement</div>
            </div>
          </div>
        </div>

      </DialogContent>
    </Dialog>
  );
}
