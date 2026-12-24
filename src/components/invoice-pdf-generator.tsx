import { useState, useRef, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { formatMoney } from "@/lib/format";
import { 
  FileText, 
  Plus, 
  Trash2, 
  Download, 
  Printer, 
  ChevronDown, 
  Check, 
  LayoutGrid, 
  Palette, 
  Layers, 
  Upload, 
  X, 
  Building2, 
  User, 
  CreditCard, 
  Sparkles, 
  Bookmark, 
  Save, 
  FolderPlus, 
  SlidersHorizontal,
  CheckCircle2,
  FileSpreadsheet,
  PenTool,
  Info,
  ArrowLeft,
  ZoomIn,
  ZoomOut
} from "lucide-react";
import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type CustomField = {
  id: string;
  label: string;
  value: string;
};

export type LineItem = { 
  id: string; 
  description: string; 
  quantity: number; 
  price: number; 
};

export type InvoiceTemplate = "minimal-grid" | "swiss-editorial" | "vanguard-receipt" | "executive-noir";

export type InvoicePreset = {
  id: string;
  name: string;
  isDefault?: boolean;
  template: InvoiceTemplate;
  accentColor: string;
  customLogo: string | null;
  documentTitle: string;
  
  // Issuer
  issuerHeading: string;
  companyName: string;
  companyTagline: string;
  issuerFields: CustomField[];

  // Recipient
  recipientHeading: string;
  clientName: string;
  projectName: string;
  recipientFields: CustomField[];

  // Payment
  paymentHeading: string;
  paymentMethodName: string;
  paymentFields: CustomField[];

  // Terms & Notes
  termsHeading: string;
  paymentTerms: string;
  notesHeading: string;
  notesContent: string;

  // Column Labels
  colNumberLabel: string;
  colDescLabel: string;
  colQtyLabel: string;
  colPriceLabel: string;
  colTotalLabel: string;

  // Summary Labels
  subtotalLabel: string;
  taxLabel: string;
  totalLabel: string;
  taxPercent: number;

  // Authorization
  authHeading: string;
  authorizedBy: string;
  statusLabel: string;
  footerDisclaimer: string;
};

const TEMPLATES: Array<{ id: InvoiceTemplate; name: string; desc: string; tag: string }> = [
  { id: "minimal-grid", name: "Minimal Grid", desc: "Clean curved grid with bold period title", tag: "Modern" },
  { id: "swiss-editorial", name: "Studio Editorial", desc: "Swiss typography with clean divider rules", tag: "Editorial" },
  { id: "vanguard-receipt", name: "Vanguard Accent", desc: "Bold vibrant header with watermark badge", tag: "Executive" },
  { id: "executive-noir", name: "Executive Noir", desc: "High-contrast matte black with sharp lines", tag: "Dark Mode" },
];

const ACCENT_COLORS = [
  { name: "Capient Emerald", hex: "#3DDC97" },
  { name: "Deep Forest", hex: "#047857" },
  { name: "Ocean Azure", hex: "#0ea5e9" },
  { name: "Obsidian Black", hex: "#0f172a" },
  { name: "Rose Crimson", hex: "#e11d48" },
  { name: "Amber Gold", hex: "#f59e0b" },
];

const DEFAULT_PRESETS: InvoicePreset[] = [
  {
    id: "preset-default",
    name: "Capient Executive (Default)",
    isDefault: true,
    template: "minimal-grid",
    accentColor: "#3DDC97",
    customLogo: null,
    documentTitle: "INVOICE",
    issuerHeading: "Issued By",
    companyName: "Capient Studio",
    companyTagline: "Smart Business, Better Results",
    issuerFields: [
      { id: "i1", label: "Address", value: "123 Business Avenue, Suite 400" },
      { id: "i2", label: "Email", value: "billing@capientstudio.com" },
      { id: "i3", label: "Phone", value: "+1 (555) 019-2834" },
    ],
    recipientHeading: "Billed To",
    clientName: "Jonathan Patterson",
    projectName: "Enterprise Advisory",
    recipientFields: [
      { id: "r1", label: "Address", value: "742 Evergreen Terrace, Springfield" },
      { id: "r2", label: "Phone", value: "+92 334 2591333" },
      { id: "r3", label: "Tax ID", value: "US-89234812" },
    ],
    paymentHeading: "Payment Method",
    paymentMethodName: "Bank Wire Transfer",
    paymentFields: [
      { id: "p1", label: "Bank", value: "Capient Global Treasury" },
      { id: "p2", label: "Account Name", value: "Henrietta Mitchell" },
      { id: "p3", label: "Account No", value: "08573230001106" },
      { id: "p4", label: "IBAN", value: "US89 CAPG 0857 3230 0011 06" },
    ],
    termsHeading: "Terms & Conditions",
    paymentTerms: "Payment is due within 30 calendar days from invoice issue date. Invoices remaining unpaid past the due date may accrue interest at 1.5% per month.",
    notesHeading: "Notes & Instructions",
    notesContent: "Thank you for your partnership. Please include the invoice number in the bank reference field upon remittance.",
    colNumberLabel: "No",
    colDescLabel: "Description",
    colQtyLabel: "Qty",
    colPriceLabel: "Unit Price",
    colTotalLabel: "Total",
    subtotalLabel: "Sub Total",
    taxLabel: "Tax / VAT",
    totalLabel: "Total Settlement",
    taxPercent: 10,
    authHeading: "Authorized By",
    authorizedBy: "Finance Operations • Capient Studio",
    statusLabel: "Settled & Verified",
    footerDisclaimer: "Officially verified and ledger locked",
  },
  {
    id: "preset-tech-noir",
    name: "Obsidian Tech & Consulting",
    isDefault: true,
    template: "executive-noir",
    accentColor: "#3DDC97",
    customLogo: null,
    documentTitle: "TAX INVOICE",
    issuerHeading: "Service Provider",
    companyName: "Orion Edge Engineering",
    companyTagline: "High-Performance Software & Capital Systems",
    issuerFields: [
      { id: "i1", label: "Headquarters", value: "Financial District, New York, NY" },
      { id: "i2", label: "Tax ID", value: "EIN-9842104" },
    ],
    recipientHeading: "Client Account",
    clientName: "Dheeraj Kumar",
    projectName: "Venture Ledger Pro",
    recipientFields: [
      { id: "r1", label: "Phone", value: "+92 3342591333" },
      { id: "r2", label: "Location", value: "Karachi, Pakistan" },
    ],
    paymentHeading: "Wire Instructions",
    paymentMethodName: "Direct Wire / ACH",
    paymentFields: [
      { id: "p1", label: "Bank", value: "Standard Chartered" },
      { id: "p2", label: "Account Number", value: "08573230001106" },
      { id: "p3", label: "SWIFT / BIC", value: "SCBLPKKA" },
    ],
    termsHeading: "Terms of Settlement",
    paymentTerms: "Net 15 days upon milestone sign-off. Electronic remittances must reference invoice ID.",
    notesHeading: "Milestone Details",
    notesContent: "All deliverables verified and deployed to production environment.",
    colNumberLabel: "#",
    colDescLabel: "Deliverables & Scope",
    colQtyLabel: "Hours",
    colPriceLabel: "Hourly Rate",
    colTotalLabel: "Amount",
    subtotalLabel: "Gross Subtotal",
    taxLabel: "State Tax",
    totalLabel: "Grand Total",
    taxPercent: 0,
    authHeading: "Executive Approval",
    authorizedBy: "Managing Partner • Orion Edge",
    statusLabel: "Pending Settlement",
    footerDisclaimer: "Officially verified and ledger locked",
  }
];

export function InvoicePdfGenerator({ 
  invoice, 
  clientName: initialClientName, 
  projectName: initialProjectName, 
  currency = "USD",
  plannerId,
  mode = "modal",
  onBack,
}: { 
  invoice: any; 
  clientName: string; 
  projectName?: string; 
  currency?: string; 
  plannerId?: string;
  mode?: "modal" | "page";
  onBack?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"preset" | "branding" | "parties" | "items" | "payment" | "labels">("preset");
  const [previewZoom, setPreviewZoom] = useState(0.85);
  
  // Presets list (cloud synced + local storage fallback)
  const [presets, setPresets] = useState<InvoicePreset[]>(DEFAULT_PRESETS);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(DEFAULT_PRESETS[0].id);
  const [presetNameInput, setPresetNameInput] = useState("");
  const [showSavePresetDialog, setShowSavePresetDialog] = useState(false);

  // Template & Theme
  const [template, setTemplate] = useState<InvoiceTemplate>("minimal-grid");
  const [accentColor, setAccentColor] = useState(ACCENT_COLORS[0].hex);
  const [customLogo, setCustomLogo] = useState<string | null>(null);
  const [documentTitle, setDocumentTitle] = useState("INVOICE");

  // Metadata
  const [invoiceNumber, setInvoiceNumber] = useState(invoice.invoice_number || "01234");
  const [issueDate, setIssueDate] = useState(invoice.issue_date || new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(invoice.due_date || "");
  
  // Issuer (From)
  const [issuerHeading, setIssuerHeading] = useState("Issued By");
  const [companyName, setCompanyName] = useState("Capient Studio");
  const [companyTagline, setCompanyTagline] = useState("Smart Business, Better Results");
  const [issuerFields, setIssuerFields] = useState<CustomField[]>([
    { id: "i1", label: "Address", value: "123 Business Avenue, Suite 400" },
    { id: "i2", label: "Email", value: "billing@capientstudio.com" },
    { id: "i3", label: "Phone", value: "+1 (555) 019-2834" },
  ]);

  // Recipient (To)
  const [recipientHeading, setRecipientHeading] = useState("Billed To");
  const [clientName, setClientName] = useState(initialClientName || "Jonathan Patterson");
  const [projectName, setProjectName] = useState(initialProjectName || "");
  const [recipientFields, setRecipientFields] = useState<CustomField[]>([
    { id: "r1", label: "Address", value: "742 Evergreen Terrace, Springfield" },
    { id: "r2", label: "Phone", value: "+92 334 2591333" },
  ]);

  // Payment
  const [paymentHeading, setPaymentHeading] = useState("Payment Method");
  const [paymentMethodName, setPaymentMethodName] = useState("Bank Wire Transfer");
  const [paymentFields, setPaymentFields] = useState<CustomField[]>([
    { id: "p1", label: "Bank", value: "Capient Global Treasury" },
    { id: "p2", label: "Account Name", value: "Henrietta Mitchell" },
    { id: "p3", label: "Account No", value: "08573230001106" },
  ]);

  // Terms & Notes
  const [termsHeading, setTermsHeading] = useState("Terms & Conditions");
  const [paymentTerms, setPaymentTerms] = useState("All invoices must be paid within 30 days from the date of invoice. Late payments may incur additional charges.");
  const [notesHeading, setNotesHeading] = useState("Notes");
  const [notesContent, setNotesContent] = useState("Thank you for your business. Please quote invoice ID on transfer reference.");

  // Column Labels
  const [colNumberLabel, setColNumberLabel] = useState("No");
  const [colDescLabel, setColDescLabel] = useState("Description");
  const [colQtyLabel, setColQtyLabel] = useState("Qty");
  const [colPriceLabel, setColPriceLabel] = useState("Unit Price");
  const [colTotalLabel, setColTotalLabel] = useState("Total");

  // Summary Labels
  const [subtotalLabel, setSubtotalLabel] = useState("Sub Total");
  const [taxLabel, setTaxLabel] = useState("Tax / VAT");
  const [totalLabel, setTotalLabel] = useState("Total");
  const [taxPercent, setTaxPercent] = useState<number>(10);

  // Authorization
  const [authHeading, setAuthHeading] = useState("Authorized By");
  const [authorizedBy, setAuthorizedBy] = useState("Finance Operations • Capient Studio");
  const [statusLabel, setStatusLabel] = useState(
    invoice.status === "paid" ? "Paid in Full" : invoice.status === "pending" ? "Pending Settlement" : "Settled & Verified"
  );
  const [footerDisclaimer, setFooterDisclaimer] = useState("Officially verified and ledger locked");

  // Items
  const [items, setItems] = useState<LineItem[]>([
    { id: "1", description: "Tax Preparation & Structuring", quantity: 4, price: 30 },
    { id: "2", description: "Financial Planning & Allocation", quantity: 5, price: 40 },
    { id: "3", description: "Stocks & Assets Advisory", quantity: 1, price: 65 },
    { id: "4", description: "Annuities & Capital Management", quantity: 2, price: 45 },
  ]);

  const [isGenerating, setIsGenerating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const hiddenRenderRef = useRef<HTMLDivElement>(null);

  // Load Saved Presets from Supabase planner config & localStorage
  useEffect(() => {
    const loadPresets = async () => {
      let loaded: InvoicePreset[] = DEFAULT_PRESETS;
      try {
        const local = localStorage.getItem("capient_invoice_presets");
        if (local) {
          const parsed = JSON.parse(local);
          if (Array.isArray(parsed) && parsed.length > 0) loaded = parsed;
        }

        if (plannerId) {
          const { data } = await supabase.from("planners").select("custom_config").eq("id", plannerId).maybeSingle();
          if (data?.custom_config && (data.custom_config as any).invoice_presets) {
            const cloudPresets = (data.custom_config as any).invoice_presets as InvoicePreset[];
            if (Array.isArray(cloudPresets) && cloudPresets.length > 0) {
              loaded = cloudPresets;
              localStorage.setItem("capient_invoice_presets", JSON.stringify(cloudPresets));
            }
          }
        }
      } catch (e) {
        console.warn("Could not load invoice presets", e);
      }
      setPresets(loaded);
    };

    if (open) {
      loadPresets();
    }
  }, [open, plannerId]);

  // Sync prop updates when modal opens
  useEffect(() => {
    if (open) {
      setInvoiceNumber(invoice.invoice_number || "01234");
      setIssueDate(invoice.issue_date || new Date().toISOString().slice(0, 10));
      setDueDate(invoice.due_date || "");
      if (initialClientName) setClientName(initialClientName);
      if (initialProjectName) setProjectName(initialProjectName);
      if (invoice.status === "paid") setStatusLabel("Paid in Full");
      else if (invoice.status === "pending") setStatusLabel("Pending Settlement");
    }
  }, [open, invoice, initialClientName, initialProjectName]);

  // Apply a preset to active state
  const applyPreset = (preset: InvoicePreset) => {
    setSelectedPresetId(preset.id);
    setTemplate(preset.template || "minimal-grid");
    setAccentColor(preset.accentColor || ACCENT_COLORS[0].hex);
    if (preset.customLogo !== undefined) setCustomLogo(preset.customLogo);
    setDocumentTitle(preset.documentTitle || "INVOICE");
    
    // Issuer
    setIssuerHeading(preset.issuerHeading || "Issued By");
    setCompanyName(preset.companyName || "Capient Studio");
    setCompanyTagline(preset.companyTagline || "");
    if (preset.issuerFields) setIssuerFields(preset.issuerFields);

    // Recipient
    setRecipientHeading(preset.recipientHeading || "Billed To");
    if (!initialClientName) setClientName(preset.clientName || "");
    if (!initialProjectName) setProjectName(preset.projectName || "");
    if (preset.recipientFields) setRecipientFields(preset.recipientFields);

    // Payment
    setPaymentHeading(preset.paymentHeading || "Payment Method");
    setPaymentMethodName(preset.paymentMethodName || "Bank Transfer");
    if (preset.paymentFields) setPaymentFields(preset.paymentFields);

    // Terms & Notes
    setTermsHeading(preset.termsHeading || "Terms & Conditions");
    setPaymentTerms(preset.paymentTerms || "");
    setNotesHeading(preset.notesHeading || "Notes");
    setNotesContent(preset.notesContent || "");

    // Column Labels
    setColNumberLabel(preset.colNumberLabel || "No");
    setColDescLabel(preset.colDescLabel || "Description");
    setColQtyLabel(preset.colQtyLabel || "Qty");
    setColPriceLabel(preset.colPriceLabel || "Unit Price");
    setColTotalLabel(preset.colTotalLabel || "Total");

    // Summaries
    setSubtotalLabel(preset.subtotalLabel || "Sub Total");
    setTaxLabel(preset.taxLabel || "Tax / VAT");
    setTotalLabel(preset.totalLabel || "Total");
    setTaxPercent(preset.taxPercent ?? 10);

    // Auth
    setAuthHeading(preset.authHeading || "Authorized By");
    setAuthorizedBy(preset.authorizedBy || "");
    setFooterDisclaimer(preset.footerDisclaimer || "Officially verified and ledger locked");

    toast.success(`Applied preset: ${preset.name}`);
  };

  // Save current configuration as a new preset
  const handleSaveAsPreset = async (name: string) => {
    if (!name.trim()) return;

    const newPreset: InvoicePreset = {
      id: `preset-${Date.now()}`,
      name: name.trim(),
      template,
      accentColor,
      customLogo,
      documentTitle,
      issuerHeading,
      companyName,
      companyTagline,
      issuerFields,
      recipientHeading,
      clientName,
      projectName,
      recipientFields,
      paymentHeading,
      paymentMethodName,
      paymentFields,
      termsHeading,
      paymentTerms,
      notesHeading,
      notesContent,
      colNumberLabel,
      colDescLabel,
      colQtyLabel,
      colPriceLabel,
      colTotalLabel,
      subtotalLabel,
      taxLabel,
      totalLabel,
      taxPercent,
      authHeading,
      authorizedBy,
      statusLabel,
      footerDisclaimer,
    };

    const updated = [...presets.filter(p => p.id !== newPreset.id), newPreset];
    setPresets(updated);
    setSelectedPresetId(newPreset.id);
    localStorage.setItem("capient_invoice_presets", JSON.stringify(updated));

    // Sync to Supabase Planner
    if (plannerId) {
      try {
        const { data: currentPlanner } = await supabase.from("planners").select("custom_config").eq("id", plannerId).maybeSingle();
        const currentConfig = (currentPlanner?.custom_config as any) || {};
        await supabase.from("planners").update({
          custom_config: { ...currentConfig, invoice_presets: updated }
        }).eq("id", plannerId);
      } catch (e) {
        console.warn("Could not sync preset to cloud", e);
      }
    }

    setShowSavePresetDialog(false);
    setPresetNameInput("");
    toast.success(`Preset "${name}" saved & synced cross-device!`);
  };

  // Delete a preset
  const handleDeletePreset = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = presets.filter(p => p.id !== id);
    setPresets(updated);
    localStorage.setItem("capient_invoice_presets", JSON.stringify(updated));

    if (selectedPresetId === id && updated.length > 0) {
      applyPreset(updated[0]);
    }

    if (plannerId) {
      try {
        const { data: currentPlanner } = await supabase.from("planners").select("custom_config").eq("id", plannerId).maybeSingle();
        const currentConfig = (currentPlanner?.custom_config as any) || {};
        await supabase.from("planners").update({
          custom_config: { ...currentConfig, invoice_presets: updated }
        }).eq("id", plannerId);
      } catch (e) {}
    }

    toast.success("Preset deleted");
  };

  // Calculations
  const subtotal = items.reduce((sum, item) => sum + ((Number(item.quantity) || 0) * (Number(item.price) || 0)), 0);
  const taxAmount = (subtotal * (Number(taxPercent) || 0)) / 100;
  const total = subtotal + taxAmount;

  // Logo upload
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        setCustomLogo(reader.result as string);
        toast.success("Logo uploaded");
      };
      reader.readAsDataURL(file);
    }
  };

  // Download high-res PDF
  const handleDownloadPdf = async () => {
    const targetElement = hiddenRenderRef.current || printRef.current;
    if (!targetElement) return;

    try {
      setIsGenerating(true);
      
      const dataUrl = await toPng(targetElement, {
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
      pdf.save(`${invoiceNumber || 'Invoice'}.pdf`);
      toast.success("Invoice PDF generated successfully!");
      setOpen(false);
    } catch (err) {
      console.error("Invoice PDF generation failed:", err);
      toast.error("PDF generation issue. Try Native Print option.");
    } finally {
      setIsGenerating(false);
    }
  };

  // Native Print
  const handlePrint = () => {
    const targetElement = hiddenRenderRef.current || printRef.current;
    if (!targetElement) return;

    const printContent = targetElement.outerHTML;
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
          <title>${documentTitle} ${invoiceNumber}</title>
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
    }, 500);
  };

  // ==========================================================
  // TEMPLATE 1: MINIMAL GRID (Curved Modern Frame)
  // ==========================================================
  const renderMinimalGrid = (isStatic = false) => (
    <div
      style={{
        width: '210mm',
        minHeight: '297mm',
        height: '297mm',
        backgroundColor: '#fbfbfa',
        color: '#1c1917',
        fontFamily: "'Questrial', sans-serif",
        position: 'relative',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '42px 46px 30px 46px',
        boxShadow: isStatic ? 'none' : '0 25px 50px -12px rgba(0, 0, 0, 0.45)',
      }}
    >
      <div>
        {/* Top Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            {customLogo ? (
              <img src={customLogo} alt="Logo" style={{ height: '38px', maxWidth: '160px', objectFit: 'contain' }} />
            ) : (
              <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '20px', fontWeight: 800, color: accentColor }}>
                {companyName}
              </div>
            )}
            <h1 style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '32px', fontWeight: 700, margin: 0, letterSpacing: '-0.5px', color: '#111827' }}>
              {documentTitle}<span style={{ color: accentColor }}>.</span>
            </h1>
          </div>

          <div style={{ fontFamily: "'Questrial', sans-serif", fontSize: '26px', color: '#44403c', fontWeight: 300 }}>
            No. <span style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontWeight: 700, color: '#1c1917' }}>{invoiceNumber}</span>
          </div>
        </div>

        {/* Issued To & Dates */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: '20px', marginBottom: '24px', fontSize: '11px', color: '#57534e' }}>
          {/* Billed To */}
          <div>
            <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', color: '#1c1917', marginBottom: '4px' }}>
              {recipientHeading}:
            </div>
            <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '13.5px', fontWeight: 700, color: '#1c1917' }}>
              {clientName || 'Valued Client'}
            </div>
            {projectName && <div style={{ color: '#78716c', marginTop: '1px' }}>Project: {projectName}</div>}
            {recipientFields.map(f => (
              <div key={f.id} style={{ color: '#78716c', marginTop: '1px' }}>
                {f.label ? <strong style={{ color: '#44403c' }}>{f.label}: </strong> : null}{f.value}
              </div>
            ))}
          </div>

          {/* Issuer / From */}
          <div>
            <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', color: '#1c1917', marginBottom: '4px' }}>
              {issuerHeading}:
            </div>
            <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '13px', fontWeight: 700, color: '#1c1917' }}>
              {companyName}
            </div>
            {companyTagline && <div style={{ color: '#78716c', marginTop: '1px' }}>{companyTagline}</div>}
            {issuerFields.map(f => (
              <div key={f.id} style={{ color: '#78716c', marginTop: '1px' }}>
                {f.label ? <strong style={{ color: '#44403c' }}>{f.label}: </strong> : null}{f.value}
              </div>
            ))}
          </div>

          {/* Dates & Status */}
          <div style={{ textAlign: 'right', lineHeight: '1.6' }}>
            <div><span style={{ color: '#78716c' }}>Issue Date:</span> <strong style={{ color: '#1c1917', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{issueDate || 'N/A'}</strong></div>
            <div><span style={{ color: '#78716c' }}>Due Date:</span> <strong style={{ color: '#1c1917', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{dueDate || 'On Receipt'}</strong></div>
            <div style={{ marginTop: '3px' }}><span style={{ color: '#78716c' }}>Status:</span> <strong style={{ color: accentColor, fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{statusLabel}</strong></div>
          </div>
        </div>

        {/* Curved Modern Grid Table */}
        <div style={{ border: '1.5px solid #e7e5e4', borderRadius: '14px', overflow: 'hidden', marginBottom: '22px', backgroundColor: '#ffffff' }}>
          {/* Header */}
          <div style={{ display: 'grid', gridTemplateColumns: '4.5fr 1.5fr 1fr 2fr', backgroundColor: '#f5f5f4', borderBottom: '1px solid #e7e5e4', padding: '11px 18px', fontSize: '9.5px', fontFamily: "'Samsung Sharp Sans', sans-serif", fontWeight: 700, letterSpacing: '0.6px', textTransform: 'uppercase', color: '#44403c' }}>
            <div>{colDescLabel}</div>
            <div style={{ textAlign: 'right' }}>{colPriceLabel}</div>
            <div style={{ textAlign: 'center' }}>{colQtyLabel}</div>
            <div style={{ textAlign: 'right' }}>{colTotalLabel}</div>
          </div>

          {/* Rows */}
          {items.map((item, idx) => {
            const rowSubtotal = (Number(item.quantity) || 0) * (Number(item.price) || 0);
            return (
              <div key={idx} style={{ display: 'grid', gridTemplateColumns: '4.5fr 1.5fr 1fr 2fr', padding: '11px 18px', borderBottom: '1px solid #f0eee9', backgroundColor: idx % 2 === 1 ? '#fafaf9' : '#ffffff', fontSize: '11.5px', alignItems: 'center' }}>
                <div style={{ fontWeight: 500, color: '#292524' }}>{item.description || 'Deliverables'}</div>
                <div style={{ textAlign: 'right', color: '#57534e', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{formatMoney(Number(item.price) || 0, currency)}</div>
                <div style={{ textAlign: 'center', color: '#57534e', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{item.quantity}</div>
                <div style={{ textAlign: 'right', fontWeight: 700, color: '#1c1917', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{formatMoney(rowSubtotal, currency)}</div>
              </div>
            );
          })}

          {/* Tax row */}
          {taxPercent > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: '7fr 2fr', backgroundColor: '#ffffff', padding: '9px 18px', borderTop: '1px solid #e7e5e4', alignItems: 'center' }}>
              <div style={{ textAlign: 'right', paddingRight: '20px', fontSize: '11px', color: '#78716c' }}>
                {taxLabel} ({taxPercent}%)
              </div>
              <div style={{ textAlign: 'right', fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '12.5px', fontWeight: 600, color: '#44403c' }}>
                {formatMoney(taxAmount, currency)}
              </div>
            </div>
          )}

          {/* Total Row */}
          <div style={{ display: 'grid', gridTemplateColumns: '7fr 2fr', backgroundColor: '#f5f5f4', padding: '12px 18px', borderTop: '2px solid #e7e5e4', alignItems: 'center' }}>
            <div style={{ textAlign: 'right', paddingRight: '20px', fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', color: '#44403c' }}>
              {totalLabel}
            </div>
            <div style={{ textAlign: 'right', fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '16.5px', fontWeight: 700, color: accentColor }}>
              {formatMoney(total, currency)}
            </div>
          </div>
        </div>
      </div>

      {/* Footer Details */}
      <div>
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '30px', borderTop: '1px solid #e7e5e4', paddingTop: '14px', fontSize: '10.5px', color: '#57534e', marginBottom: '12px' }}>
          <div>
            <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#1c1917', marginBottom: '3px' }}>
              {termsHeading}
            </div>
            <div style={{ lineHeight: '1.45', color: '#78716c' }}>
              {paymentTerms}
            </div>
            {notesContent && (
              <div style={{ marginTop: '6px' }}>
                <strong style={{ color: '#1c1917' }}>{notesHeading}: </strong>
                <span style={{ color: '#78716c' }}>{notesContent}</span>
              </div>
            )}
          </div>

          <div style={{ textAlign: 'right' }}>
            <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#1c1917', marginBottom: '3px' }}>
              {paymentHeading} ({paymentMethodName})
            </div>
            {paymentFields.map(f => (
              <div key={f.id} style={{ lineHeight: '1.45' }}>
                <span style={{ color: '#78716c' }}>{f.label}: </span>
                <strong style={{ color: '#1c1917', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{f.value}</strong>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '9px', color: '#a8a29e', borderTop: '1px solid #f0eee9', paddingTop: '8px' }}>
          <span>{footerDisclaimer}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span>Powered by</span>
            <img src="/light-logo.png" alt="Capient" crossOrigin="anonymous" style={{ height: '11px', width: 'auto' }} />
          </div>
        </div>
      </div>
    </div>
  );

  // ==========================================================
  // TEMPLATE 2: SWISS EDITORIAL
  // ==========================================================
  const renderSwissEditorial = (isStatic = false) => (
    <div
      style={{
        width: '210mm',
        minHeight: '297mm',
        height: '297mm',
        backgroundColor: '#ffffff',
        color: '#09090b',
        fontFamily: "'Questrial', sans-serif",
        position: 'relative',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '44px 46px 30px 46px',
        boxShadow: isStatic ? 'none' : '0 25px 50px -12px rgba(0, 0, 0, 0.45)',
      }}
    >
      <div>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '32px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
            {customLogo ? (
              <img src={customLogo} alt="Logo" style={{ height: '40px', maxWidth: '170px', objectFit: 'contain' }} />
            ) : (
              <span style={{ fontSize: '30px', lineHeight: '1', fontWeight: 900, color: accentColor, fontFamily: "'Samsung Sharp Sans', sans-serif" }}>+</span>
            )}
            <div>
              <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '22px', fontWeight: 800, lineHeight: '1.1', color: '#09090b' }}>
                {companyName}
              </div>
              <div style={{ fontSize: '10.5px', color: '#71717a', marginTop: '3px' }}>
                {companyTagline}
              </div>
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '22px', fontWeight: 700, color: '#09090b' }}>
              {documentTitle}
            </div>
            <div style={{ fontSize: '11px', color: '#71717a', marginTop: '3px', lineHeight: '1.5' }}>
              <div>Invoice No. <span style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontWeight: 700, color: '#09090b' }}>{invoiceNumber}</span></div>
              <div>Date: {issueDate || 'N/A'}</div>
            </div>
          </div>
        </div>

        {/* Billed To & From Blocks */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: '20px', marginBottom: '26px', fontSize: '11px' }}>
          <div>
            <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#09090b', marginBottom: '4px' }}>
              {recipientHeading}:
            </div>
            <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '14px', fontWeight: 700, color: '#09090b' }}>
              {clientName || 'Client Name'}
            </div>
            {projectName && <div style={{ fontSize: '11px', color: '#71717a', marginTop: '2px' }}>Project: {projectName}</div>}
            {recipientFields.map(f => (
              <div key={f.id} style={{ color: '#71717a', marginTop: '1px' }}>
                {f.label ? <span>{f.label}: </span> : null}<strong style={{ color: '#09090b' }}>{f.value}</strong>
              </div>
            ))}
          </div>

          <div>
            <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#09090b', marginBottom: '4px' }}>
              {issuerHeading}:
            </div>
            <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '13px', fontWeight: 700, color: '#09090b' }}>
              {companyName}
            </div>
            {issuerFields.map(f => (
              <div key={f.id} style={{ color: '#71717a', marginTop: '1px' }}>
                {f.label ? <span>{f.label}: </span> : null}{f.value}
              </div>
            ))}
          </div>

          <div style={{ textAlign: 'right', color: '#71717a', lineHeight: '1.6' }}>
            <div>Due Date: <strong style={{ color: '#09090b', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{dueDate || 'On Receipt'}</strong></div>
            <div>Status: <strong style={{ color: accentColor, fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{statusLabel}</strong></div>
          </div>
        </div>

        {/* Minimalist Table */}
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '22px' }}>
          <thead>
            <tr style={{ borderBottom: '1.5px solid #18181b' }}>
              <th style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '10.5px', fontWeight: 700, color: '#09090b', paddingBottom: '7px', textAlign: 'left' }}>
                {colDescLabel}
              </th>
              <th style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '10.5px', fontWeight: 700, color: '#09090b', paddingBottom: '7px', textAlign: 'center', width: '80px' }}>
                {colQtyLabel}
              </th>
              <th style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '10.5px', fontWeight: 700, color: '#09090b', paddingBottom: '7px', textAlign: 'right', width: '110px' }}>
                {colPriceLabel}
              </th>
              <th style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '10.5px', fontWeight: 700, color: '#09090b', paddingBottom: '7px', textAlign: 'right', width: '120px' }}>
                {colTotalLabel}
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => {
              const itemTotal = (Number(item.quantity) || 0) * (Number(item.price) || 0);
              return (
                <tr key={idx} style={{ borderBottom: '1px solid #e4e4e7' }}>
                  <td style={{ padding: '11px 0', fontSize: '12px', color: '#27272a', fontWeight: 500 }}>
                    {item.description || 'Deliverables'}
                  </td>
                  <td style={{ padding: '11px 0', fontSize: '12px', color: '#71717a', textAlign: 'center', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>
                    {item.quantity}
                  </td>
                  <td style={{ padding: '11px 0', fontSize: '12px', color: '#71717a', textAlign: 'right', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>
                    {formatMoney(Number(item.price) || 0, currency)}
                  </td>
                  <td style={{ padding: '11px 0', fontSize: '12px', fontWeight: 700, color: '#09090b', textAlign: 'right', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>
                    {formatMoney(itemTotal, currency)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Due Date & Subtotal */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', borderBottom: '1px solid #18181b', paddingBottom: '14px', marginBottom: '22px' }}>
          <div style={{ width: '240px', textAlign: 'right', fontSize: '11.5px', lineHeight: '1.8' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#71717a' }}>
              <span>{subtotalLabel}</span>
              <span style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontWeight: 700, color: '#09090b' }}>{formatMoney(subtotal, currency)}</span>
            </div>
            {taxPercent > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#71717a' }}>
                <span>{taxLabel} ({taxPercent}%)</span>
                <span style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontWeight: 600, color: '#09090b' }}>{formatMoney(taxAmount, currency)}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #e4e4e7', paddingTop: '5px', marginTop: '4px' }}>
              <span style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '12.5px', fontWeight: 800, color: '#09090b' }}>{totalLabel}</span>
              <span style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '16.5px', fontWeight: 800, color: accentColor }}>
                {formatMoney(total, currency)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div>
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '30px', fontSize: '10.5px', color: '#71717a' }}>
          <div>
            <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '11px', fontWeight: 800, color: '#09090b', marginBottom: '3px' }}>
              {termsHeading}
            </div>
            <div style={{ lineHeight: '1.45' }}>{paymentTerms}</div>
            {notesContent && <div style={{ marginTop: '4px' }}><strong>{notesHeading}: </strong>{notesContent}</div>}
          </div>

          <div>
            <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '11px', fontWeight: 800, color: '#09090b', marginBottom: '3px' }}>
              {paymentHeading} ({paymentMethodName})
            </div>
            {paymentFields.map(f => (
              <div key={f.id} style={{ lineHeight: '1.45' }}>
                <span>{f.label}: </span>
                <strong style={{ color: '#09090b', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{f.value}</strong>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px', paddingTop: '8px', borderTop: '1px solid #f4f4f5', fontSize: '9px', color: '#a1a1aa' }}>
          <span>{footerDisclaimer}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span>Powered by</span>
            <img src="/light-logo.png" alt="Capient" crossOrigin="anonymous" style={{ height: '11px', width: 'auto' }} />
          </div>
        </div>
      </div>
    </div>
  );

  // ==========================================================
  // TEMPLATE 3: VANGUARD ACCENT
  // ==========================================================
  const renderVanguardReceipt = (isStatic = false) => (
    <div
      style={{
        width: '210mm',
        minHeight: '297mm',
        height: '297mm',
        backgroundColor: '#0a0d0c',
        color: '#f8fafc',
        fontFamily: "'Questrial', sans-serif",
        position: 'relative',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        overflow: 'hidden',
        boxShadow: isStatic ? 'none' : '0 25px 50px -12px rgba(0, 0, 0, 0.65)',
      }}
    >
      {/* Top Banner */}
      <div 
        style={{ 
          background: `linear-gradient(135deg, ${accentColor} 0%, #047857 100%)`, 
          padding: '34px 42px 28px 42px',
          color: '#ffffff',
          position: 'relative',
          borderBottomLeftRadius: '22px',
          borderBottomRightRadius: '22px',
          overflow: 'hidden'
        }}
      >
        <div style={{ position: 'absolute', right: '16px', top: '-10px', fontSize: '100px', fontFamily: "'Samsung Sharp Sans', sans-serif", fontWeight: 900, color: 'rgba(255, 255, 255, 0.08)', pointerEvents: 'none', lineHeight: '1' }}>
          {new Date().getFullYear()}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', position: 'relative', zIndex: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {customLogo ? (
              <img src={customLogo} alt="Logo" style={{ height: '36px', maxWidth: '160px', objectFit: 'contain', filter: 'brightness(0) invert(1)' }} />
            ) : (
              <img src="/light-logo.png" alt="Capient" crossOrigin="anonymous" style={{ height: '28px', width: 'auto', filter: 'brightness(0) invert(1)' }} />
            )}
            <div>
              <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '15px', fontWeight: 800 }}>
                {companyName}
              </div>
              <div style={{ fontSize: '10px', opacity: 0.9 }}>
                {companyTagline}
              </div>
            </div>
          </div>

          <div style={{ textAlign: 'right', fontSize: '10.5px' }}>
            <div style={{ opacity: 0.85 }}>{documentTitle} No.</div>
            <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontWeight: 700, fontSize: '13px' }}>{invoiceNumber}</div>
            <div style={{ opacity: 0.85, marginTop: '2px' }}>Date: {issueDate || 'N/A'}</div>
          </div>
        </div>

        <div style={{ marginTop: '20px', position: 'relative', zIndex: 10 }}>
          <h1 style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '30px', fontWeight: 900, letterSpacing: '-0.5px', margin: 0, textTransform: 'uppercase' }}>
            {documentTitle}
          </h1>
          
          <div style={{ display: 'flex', gap: '30px', marginTop: '10px', fontSize: '11px' }}>
            <div><span style={{ opacity: 0.8 }}>{recipientHeading}:</span> <strong style={{ fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{clientName || 'Valued Client'}</strong></div>
            {projectName && <div><span style={{ opacity: 0.8 }}>Project:</span> <strong style={{ fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{projectName}</strong></div>}
            <div><span style={{ opacity: 0.8 }}>Due:</span> <strong style={{ fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{dueDate || 'On Receipt'}</strong></div>
          </div>
        </div>
      </div>

      {/* Dark Body */}
      <div style={{ padding: '20px 42px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div>
          {/* Table Header */}
          <div style={{ display: 'grid', gridTemplateColumns: '4fr 1fr 2fr 2fr', backgroundColor: '#ffffff', color: '#090d0b', padding: '8px 16px', borderRadius: '99px', fontSize: '9.5px', fontFamily: "'Samsung Sharp Sans', sans-serif", fontWeight: 800, letterSpacing: '0.6px', textTransform: 'uppercase', marginBottom: '10px' }}>
            <div>{colDescLabel}</div>
            <div style={{ textAlign: 'center' }}>{colQtyLabel}</div>
            <div style={{ textAlign: 'right' }}>{colPriceLabel}</div>
            <div style={{ textAlign: 'right' }}>{colTotalLabel}</div>
          </div>

          {/* Rows */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '16px' }}>
            {items.map((item, idx) => {
              const rowTotal = (Number(item.quantity) || 0) * (Number(item.price) || 0);
              return (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '4fr 1fr 2fr 2fr', padding: '10px 16px', backgroundColor: 'rgba(255, 255, 255, 0.04)', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.06)', fontSize: '11.5px', alignItems: 'center' }}>
                  <div style={{ fontWeight: 500, color: '#f1f5f9' }}>{item.description || 'Deliverables'}</div>
                  <div style={{ textAlign: 'center', color: '#94a3b8', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{item.quantity}</div>
                  <div style={{ textAlign: 'right', color: '#94a3b8', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{formatMoney(Number(item.price) || 0, currency)}</div>
                  <div style={{ textAlign: 'right', fontWeight: 700, color: '#ffffff', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{formatMoney(rowTotal, currency)}</div>
                </div>
              );
            })}
          </div>

          {/* Total Bar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: accentColor, color: '#090d0b', padding: '11px 20px', borderRadius: '12px', fontFamily: "'Samsung Sharp Sans', sans-serif", fontWeight: 800, fontSize: '13px', marginBottom: '16px' }}>
            <span style={{ letterSpacing: '0.5px' }}>{totalLabel.toUpperCase()}</span>
            <span style={{ fontSize: '16.5px' }}>{formatMoney(total, currency)}</span>
          </div>
        </div>

        {/* Transaction Summary & Authorization */}
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '30px', borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '14px', fontSize: '10.5px', color: '#94a3b8', marginBottom: '12px' }}>
            <div>
              <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '9.5px', fontWeight: 700, textTransform: 'uppercase', color: '#ffffff', marginBottom: '4px' }}>
                {paymentHeading} ({paymentMethodName})
              </div>
              <div>Status: <strong style={{ color: accentColor, fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{statusLabel}</strong></div>
              {paymentFields.map(f => (
                <div key={f.id} style={{ marginTop: '2px' }}>
                  {f.label}: <strong style={{ color: '#ffffff' }}>{f.value}</strong>
                </div>
              ))}
            </div>

            <div style={{ textAlign: 'right' }}>
              <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '9.5px', fontWeight: 700, textTransform: 'uppercase', color: '#ffffff', marginBottom: '4px' }}>
                {authHeading}
              </div>
              <div style={{ height: '16px', borderBottom: '1px solid rgba(255, 255, 255, 0.2)', marginBottom: '4px' }}></div>
              <div>{authorizedBy}</div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '9px', color: '#64748b' }}>
            <span>{paymentTerms}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>Powered by</span>
              <img src="/light-logo.png" alt="Capient" crossOrigin="anonymous" style={{ height: '10px', width: 'auto', filter: 'brightness(0) invert(1)' }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // ==========================================================
  // TEMPLATE 4: EXECUTIVE NOIR (100% Fully Dynamic & Customizable)
  // ==========================================================
  const renderExecutiveNoir = (isStatic = false) => (
    <div
      style={{
        width: '210mm',
        minHeight: '297mm',
        height: '297mm',
        backgroundColor: '#050505',
        color: '#ffffff',
        fontFamily: "'Questrial', sans-serif",
        position: 'relative',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '38px 44px 28px 44px',
        boxShadow: isStatic ? 'none' : '0 25px 50px -12px rgba(0, 0, 0, 0.85)',
      }}
    >
      <div>
        {/* Top Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <div>
            <h1 style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '38px', fontWeight: 800, letterSpacing: '2px', color: '#ffffff', margin: 0, textTransform: 'uppercase', lineHeight: 1 }}>
              {documentTitle}
            </h1>
            <div style={{ fontSize: '11px', color: '#71717a', marginTop: '4px', letterSpacing: '0.5px' }}>
              {companyName} {companyTagline ? `• ${companyTagline}` : ''}
            </div>
          </div>

          <div>
            {customLogo ? (
              <img src={customLogo} alt="Logo" style={{ height: '44px', maxWidth: '140px', objectFit: 'contain' }} />
            ) : (
              <svg width="44" height="44" viewBox="0 0 100 100" fill="none">
                <path d="M 0,0 L 50,0 Q 100,0 100,50 L 100,100 L 50,100 Q 50,50 0,50 Z" fill="url(#noirGrad)" />
                <defs>
                  <linearGradient id="noirGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#f59e0b" />
                    <stop offset="50%" stopColor="#0ea5e9" />
                    <stop offset="100%" stopColor="#3DDC97" />
                  </linearGradient>
                </defs>
              </svg>
            )}
          </div>
        </div>

        {/* Invoice ID & Date line */}
        <div style={{ display: 'flex', gap: '36px', fontSize: '11.5px', color: '#a1a1aa', paddingBottom: '12px', borderBottom: '1px solid #27272a', marginBottom: '16px' }}>
          <div>
            <strong style={{ color: '#ffffff', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>Invoice ID:</strong> {invoiceNumber}
          </div>
          <div>
            <strong style={{ color: '#ffffff', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>Issue Date:</strong> {issueDate || 'N/A'}
          </div>
          <div>
            <strong style={{ color: '#ffffff', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>Due Date:</strong> {dueDate || 'On Receipt'}
          </div>
        </div>

        {/* Billed To & Payment Method Info (100% Dynamic & Configurable) */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '30px', paddingBottom: '14px', borderBottom: '1px solid #27272a', marginBottom: '14px', fontSize: '11px', color: '#a1a1aa' }}>
          {/* Recipient details */}
          <div>
            <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '11px', fontWeight: 700, color: '#ffffff', marginBottom: '4px' }}>
              {recipientHeading}
            </div>
            <div><span style={{ color: '#71717a' }}>Name:</span> <strong style={{ color: '#ffffff' }}>{clientName || 'Valued Client'}</strong></div>
            {projectName && <div style={{ marginTop: '2px' }}><span style={{ color: '#71717a' }}>Project:</span> <span style={{ color: '#e4e4e7' }}>{projectName}</span></div>}
            {recipientFields.map(f => (
              <div key={f.id} style={{ marginTop: '2px' }}>
                {f.label ? <span style={{ color: '#71717a' }}>{f.label}: </span> : null}
                <span style={{ color: '#e4e4e7' }}>{f.value}</span>
              </div>
            ))}
          </div>

          {/* Payment details */}
          <div>
            <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '11px', fontWeight: 700, color: '#ffffff', marginBottom: '4px' }}>
              {paymentHeading} ({paymentMethodName})
            </div>
            {paymentFields.map(f => (
              <div key={f.id} style={{ marginTop: '2px' }}>
                <span style={{ color: '#71717a' }}>{f.label}: </span>
                <strong style={{ color: '#ffffff', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{f.value}</strong>
              </div>
            ))}
          </div>
        </div>

        {/* Terms and Condition Row */}
        <div style={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: '20px', paddingBottom: '14px', borderBottom: '1px solid #27272a', marginBottom: '16px', fontSize: '10.5px', color: '#a1a1aa' }}>
          <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '10.5px', fontWeight: 700, color: '#ffffff', lineHeight: '1.3' }}>
            {termsHeading}
          </div>
          <div style={{ lineHeight: '1.45', color: '#94a3b8' }}>
            {paymentTerms}
          </div>
        </div>

        {/* Line Items Table */}
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '16px' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #27272a' }}>
              <th style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '10.5px', fontWeight: 700, color: '#ffffff', paddingBottom: '8px', textAlign: 'left', width: '36px' }}>
                {colNumberLabel}
              </th>
              <th style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '10.5px', fontWeight: 700, color: '#ffffff', paddingBottom: '8px', textAlign: 'left' }}>
                {colDescLabel}
              </th>
              <th style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '10.5px', fontWeight: 700, color: '#ffffff', paddingBottom: '8px', textAlign: 'center', width: '60px' }}>
                {colQtyLabel}
              </th>
              <th style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '10.5px', fontWeight: 700, color: '#ffffff', paddingBottom: '8px', textAlign: 'right', width: '90px' }}>
                {colPriceLabel}
              </th>
              <th style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '10.5px', fontWeight: 700, color: '#ffffff', paddingBottom: '8px', textAlign: 'right', width: '90px' }}>
                {colTotalLabel}
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => {
              const rowTotal = (Number(item.quantity) || 0) * (Number(item.price) || 0);
              return (
                <tr key={idx} style={{ borderBottom: '1px solid #18181b' }}>
                  <td style={{ padding: '9px 0', fontSize: '11px', color: '#ffffff', fontWeight: 700, fontFamily: "'Samsung Sharp Sans', sans-serif" }}>
                    {idx + 1}
                  </td>
                  <td style={{ padding: '9px 0', fontSize: '11px', color: '#e4e4e7', fontWeight: 400 }}>
                    {item.description || 'Service Description'}
                  </td>
                  <td style={{ padding: '9px 0', fontSize: '11px', color: '#a1a1aa', textAlign: 'center', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>
                    {item.quantity}
                  </td>
                  <td style={{ padding: '9px 0', fontSize: '11px', color: '#a1a1aa', textAlign: 'right', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>
                    {formatMoney(Number(item.price) || 0, currency)}
                  </td>
                  <td style={{ padding: '9px 0', fontSize: '11px', fontWeight: 700, color: '#ffffff', textAlign: 'right', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>
                    {formatMoney(rowTotal, currency)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Notes & Totals Block */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '30px', paddingBottom: '14px', borderBottom: '1px solid #27272a', marginBottom: '14px' }}>
          <div>
            <div style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '11px', fontWeight: 700, color: '#ffffff', marginBottom: '3px' }}>
              {notesHeading}
            </div>
            <div style={{ fontSize: '10px', color: '#94a3b8', lineHeight: '1.45' }}>
              {notesContent || paymentTerms}
            </div>
          </div>

          <div style={{ fontSize: '11px', lineHeight: '1.8' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#a1a1aa' }}>
              <span style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontWeight: 700, color: '#ffffff' }}>{subtotalLabel}</span>
              <span style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontWeight: 700, color: '#ffffff' }}>{formatMoney(subtotal, currency)}</span>
            </div>
            {taxPercent > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#a1a1aa' }}>
                <span>{taxLabel} ({taxPercent}%)</span>
                <span style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", color: '#ffffff' }}>{formatMoney(taxAmount, currency)}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '3px', paddingTop: '3px' }}>
              <span style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '12px', fontWeight: 800, color: '#ffffff' }}>{totalLabel}</span>
              <span style={{ fontFamily: "'Samsung Sharp Sans', sans-serif", fontSize: '15px', fontWeight: 800, color: accentColor }}>
                {formatMoney(total, currency)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Info & Permanent Capient Watermark */}
      <div>
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '30px', fontSize: '10px', color: '#a1a1aa', marginBottom: '10px' }}>
          <div style={{ lineHeight: '1.5' }}>
            <div><strong style={{ color: '#ffffff', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>Issuer:</strong> {companyName}</div>
            {issuerFields.map(f => (
              <div key={f.id}><strong style={{ color: '#ffffff', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{f.label}:</strong> {f.value}</div>
            ))}
          </div>

          <div style={{ textAlign: 'right', lineHeight: '1.5' }}>
            <div><strong style={{ color: '#ffffff', fontFamily: "'Samsung Sharp Sans', sans-serif" }}>{authHeading}:</strong> {authorizedBy}</div>
            <div>Status: <strong style={{ color: accentColor }}>{statusLabel}</strong></div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #18181b', paddingTop: '8px', fontSize: '8.5px', color: '#52525b' }}>
          <span>{footerDisclaimer}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span>Powered by</span>
            <img src="/light-logo.png" alt="Capient" crossOrigin="anonymous" style={{ height: '10px', width: 'auto', filter: 'brightness(0) invert(1)' }} />
          </div>
        </div>
      </div>
    </div>
  );

  // Render selected document template
  const renderActiveDocument = (isStatic = false) => {
    switch (template) {
      case "minimal-grid":
        return renderMinimalGrid(isStatic);
      case "swiss-editorial":
        return renderSwissEditorial(isStatic);
      case "vanguard-receipt":
        return renderVanguardReceipt(isStatic);
      case "executive-noir":
        return renderExecutiveNoir(isStatic);
      default:
        return renderMinimalGrid(isStatic);
    }
  };

  const savePresetDialog = (
    <Dialog open={showSavePresetDialog} onOpenChange={setShowSavePresetDialog}>
      <DialogContent className="bg-[#111312] border-white/10 text-white sm:max-w-md rounded-2xl font-sans">
        <DialogHeader>
          <DialogTitle className="font-['Samsung_Sharp_Sans'] text-base flex items-center gap-2">
            <Bookmark className="h-4 w-4 text-[#3DDC97]" /> Save Preset to Cloud
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <p className="text-xs text-muted-foreground font-['Questrial']">
            This preset will remember your headings, custom fields, bank details, company branding, and design templates across all your devices.
          </p>
          <div>
            <label className="text-xs text-white block mb-1">Preset Name</label>
            <Input 
              placeholder="e.g. My Agency Consulting Profile" 
              value={presetNameInput} 
              onChange={e => setPresetNameInput(e.target.value)} 
              className="bg-white/5 border-white/10 text-xs text-white rounded-xl"
              autoFocus
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => setShowSavePresetDialog(false)} className="text-xs rounded-xl">
            Cancel
          </Button>
          <Button onClick={() => handleSaveAsPreset(presetNameInput)} className="bg-[#3DDC97] text-black font-bold text-xs rounded-xl cursor-pointer">
            Save & Sync
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );

  const studioSplitBody = (
    <>
      {/* Hidden off-screen container for rendering high-res print / canvas */}
      <div style={{ position: 'fixed', left: '-9999px', top: '-9999px', pointerEvents: 'none' }}>
        <div ref={hiddenRenderRef}>
          {renderActiveDocument(true)}
        </div>
      </div>

      {/* Content Body: Left Control Panel + Right Live Preview */}
      <div className={`flex-1 flex flex-col lg:flex-row ${mode === "page" ? "min-h-0" : "overflow-hidden h-full"}`}>
        {/* Customization Sidebar */}
        <div className={`w-full ${mode === "page" ? "lg:w-[460px] xl:w-[500px]" : "lg:w-[460px]"} shrink-0 p-4 sm:p-5 overflow-y-auto border-b lg:border-b-0 lg:border-r border-white/10 space-y-4 bg-[#060807] custom-scrollbar`}>
            
            {/* Presets Bar */}
            <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-white uppercase tracking-wider font-['Samsung_Sharp_Sans'] flex items-center gap-1.5">
                  <Bookmark className="h-3.5 w-3.5 text-[#3DDC97]" /> Saved Presets (Cross-Device)
                </label>
                <button
                  type="button"
                  onClick={() => setShowSavePresetDialog(true)}
                  className="text-[11px] font-['Samsung_Sharp_Sans'] font-bold text-[#3DDC97] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <FolderPlus className="h-3 w-3" /> Save As Preset
                </button>
              </div>

              {/* Preset Selector Chips */}
              <div className="space-y-1.5">
                {presets.map((p) => {
                  const isSelected = selectedPresetId === p.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => applyPreset(p)}
                      className={`p-2 rounded-xl border text-xs flex items-center justify-between transition-all cursor-pointer ${
                        isSelected 
                          ? "bg-[#3DDC97]/15 border-[#3DDC97] text-white" 
                          : "bg-white/[0.02] border-white/5 text-muted-foreground hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <CheckCircle2 className={`h-3.5 w-3.5 shrink-0 ${isSelected ? "text-[#3DDC97]" : "text-white/20"}`} />
                        <span className="font-['Samsung_Sharp_Sans'] font-semibold truncate">{p.name}</span>
                        {p.isDefault && <span className="text-[9px] px-1.5 py-0.2 rounded bg-white/10 text-white/60">System</span>}
                      </div>

                      {!p.isDefault && (
                        <button
                          type="button"
                          onClick={(e) => handleDeletePreset(p.id, e)}
                          className="p-1 text-white/40 hover:text-rose-400 rounded transition-colors"
                          title="Delete Preset"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Navigation Tabs for Customization Sections */}
            <div className="flex items-center gap-1 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden shrink-0 border-b border-white/10">
              {[
                { id: "preset", label: "Template & Theme" },
                { id: "parties", label: "Issuer & Client" },
                { id: "payment", label: "Payment & Terms" },
                { id: "items", label: "Items & Tax" },
                { id: "labels", label: "Custom Headings" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-['Samsung_Sharp_Sans'] font-semibold transition-all shrink-0 cursor-pointer ${
                    activeTab === tab.id
                      ? "bg-[#3DDC97] text-black shadow-sm font-bold"
                      : "text-muted-foreground hover:text-white hover:bg-white/5"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* TAB 1: Template & Theme */}
            {activeTab === "preset" && (
              <div className="space-y-4">
                {/* Template Grid */}
                <div>
                  <label className="text-[11px] font-bold text-white uppercase tracking-wider block mb-2 font-['Samsung_Sharp_Sans']">
                    Template Design
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {TEMPLATES.map((t) => {
                      const isSelected = template === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setTemplate(t.id)}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer relative flex flex-col justify-between ${
                            isSelected 
                              ? "bg-[#3DDC97]/15 border-[#3DDC97] text-white shadow-[0_0_12px_rgba(61,220,151,0.15)]" 
                              : "bg-white/[0.02] border-white/10 text-muted-foreground hover:bg-white/[0.05] hover:text-white"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[11.5px] font-bold font-['Samsung_Sharp_Sans'] leading-tight">{t.name}</span>
                            {isSelected && <Check className="h-3.5 w-3.5 text-[#3DDC97] shrink-0" />}
                          </div>
                          <span className="text-[9.5px] text-muted-foreground line-clamp-1">{t.desc}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Logo Upload */}
                <div>
                  <label className="text-[11px] text-muted-foreground block mb-1">Custom Business Logo</label>
                  <input type="file" ref={fileInputRef} onChange={handleLogoUpload} accept="image/*" className="hidden" />
                  {customLogo ? (
                    <div className="flex items-center justify-between p-2 rounded-xl bg-white/5 border border-white/10">
                      <div className="flex items-center gap-2">
                        <img src={customLogo} alt="Logo" className="h-7 max-w-[80px] object-contain rounded" />
                        <span className="text-xs text-white truncate max-w-[140px]">Logo Active</span>
                      </div>
                      <Button size="icon" variant="ghost" className="h-6 w-6 text-rose-400 hover:bg-rose-400/10" onClick={() => setCustomLogo(null)}>
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ) : (
                    <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()} className="w-full bg-white/5 border-dashed border-white/20 hover:border-[#3DDC97]/40 hover:bg-[#3DDC97]/5 text-white gap-2 h-9 text-xs rounded-xl cursor-pointer">
                      <Upload className="h-3.5 w-3.5 text-[#3DDC97]" /> Upload Business Logo
                    </Button>
                  )}
                </div>

                {/* Accent Color */}
                <div>
                  <label className="text-[11px] text-muted-foreground block mb-1.5">Theme Accent Color</label>
                  <div className="flex items-center gap-2">
                    {ACCENT_COLORS.map(c => (
                      <button
                        key={c.hex}
                        onClick={() => setAccentColor(c.hex)}
                        className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${accentColor === c.hex ? 'border-white scale-110' : 'border-transparent hover:scale-105'}`}
                        style={{ backgroundColor: c.hex }}
                        title={c.name}
                      />
                    ))}
                    <input 
                      type="color" 
                      value={accentColor} 
                      onChange={e => setAccentColor(e.target.value)}
                      className="w-6 h-6 rounded-full cursor-pointer bg-transparent border-0 p-0 ml-1"
                    />
                  </div>
                </div>

                {/* Document Title & Reference */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-muted-foreground block mb-1">Doc Heading Title</label>
                    <Input value={documentTitle} onChange={e => setDocumentTitle(e.target.value)} className="bg-white/5 border-white/10 rounded-xl text-xs h-8 text-white uppercase" placeholder="INVOICE" />
                  </div>
                  <div>
                    <label className="text-[11px] text-muted-foreground block mb-1">Invoice Number</label>
                    <Input value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} className="bg-white/5 border-white/10 rounded-xl text-xs h-8 text-white" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-muted-foreground block mb-1">Issue Date</label>
                    <Input type="date" value={issueDate} onChange={e => setIssueDate(e.target.value)} className="bg-white/5 border-white/10 rounded-xl text-xs h-8 text-white px-2" />
                  </div>
                  <div>
                    <label className="text-[11px] text-muted-foreground block mb-1">Due Date</label>
                    <Input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} className="bg-white/5 border-white/10 rounded-xl text-xs h-8 text-white px-2" />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Issuer & Recipient (From & To) */}
            {activeTab === "parties" && (
              <div className="space-y-4">
                {/* 1. Recipient (Billed To) */}
                <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-white uppercase tracking-wider font-['Samsung_Sharp_Sans'] flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 text-[#3DDC97]" /> Recipient Section
                    </label>
                    <Input 
                      value={recipientHeading} 
                      onChange={e => setRecipientHeading(e.target.value)} 
                      className="bg-white/10 border-white/15 h-6 text-[11px] text-white w-28 text-right px-2" 
                      placeholder="Heading Label"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-muted-foreground block mb-0.5">Client / Customer Name</label>
                      <Input value={clientName} onChange={e => setClientName(e.target.value)} className="bg-white/5 border-white/10 text-xs h-8 text-white" />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground block mb-0.5">Project Reference</label>
                      <Input value={projectName} onChange={e => setProjectName(e.target.value)} className="bg-white/5 border-white/10 text-xs h-8 text-white" placeholder="Optional" />
                    </div>
                  </div>

                  {/* Recipient Custom Fields */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                      <span>Custom Fields (Phone, Address, Tax ID, etc.)</span>
                      <button
                        type="button"
                        onClick={() => setRecipientFields([...recipientFields, { id: `rf-${Date.now()}`, label: "Detail", value: "" }])}
                        className="text-[#3DDC97] hover:underline flex items-center gap-0.5 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" /> Add Field
                      </button>
                    </div>

                    {recipientFields.map((field, idx) => (
                      <div key={field.id} className="flex items-center gap-1.5">
                        <Input 
                          placeholder="Label (e.g. Phone)" 
                          value={field.label} 
                          onChange={(e) => {
                            const next = [...recipientFields];
                            next[idx].label = e.target.value;
                            setRecipientFields(next);
                          }} 
                          className="bg-white/5 border-white/10 h-7 text-xs text-white w-24 shrink-0" 
                        />
                        <Input 
                          placeholder="Value (+92 334..., Address, etc.)" 
                          value={field.value} 
                          onChange={(e) => {
                            const next = [...recipientFields];
                            next[idx].value = e.target.value;
                            setRecipientFields(next);
                          }} 
                          className="bg-white/5 border-white/10 h-7 text-xs text-white flex-1" 
                        />
                        <button
                          type="button"
                          onClick={() => setRecipientFields(recipientFields.filter((_, i) => i !== idx))}
                          className="p-1 text-white/40 hover:text-rose-400"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2. Issuer (Issued By) */}
                <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-white uppercase tracking-wider font-['Samsung_Sharp_Sans'] flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5 text-[#3DDC97]" /> Issuer / Company Section
                    </label>
                    <Input 
                      value={issuerHeading} 
                      onChange={e => setIssuerHeading(e.target.value)} 
                      className="bg-white/10 border-white/15 h-6 text-[11px] text-white w-28 text-right px-2" 
                      placeholder="Heading Label"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-muted-foreground block mb-0.5">Company / Business Name</label>
                      <Input value={companyName} onChange={e => setCompanyName(e.target.value)} className="bg-white/5 border-white/10 text-xs h-8 text-white" />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground block mb-0.5">Subtitle / Tagline</label>
                      <Input value={companyTagline} onChange={e => setCompanyTagline(e.target.value)} className="bg-white/5 border-white/10 text-xs h-8 text-white" placeholder="Optional" />
                    </div>
                  </div>

                  {/* Issuer Custom Fields */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                      <span>Company Details (Address, Email, Tax ID)</span>
                      <button
                        type="button"
                        onClick={() => setIssuerFields([...issuerFields, { id: `if-${Date.now()}`, label: "Field", value: "" }])}
                        className="text-[#3DDC97] hover:underline flex items-center gap-0.5 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" /> Add Field
                      </button>
                    </div>

                    {issuerFields.map((field, idx) => (
                      <div key={field.id} className="flex items-center gap-1.5">
                        <Input 
                          placeholder="Label (e.g. Email)" 
                          value={field.label} 
                          onChange={(e) => {
                            const next = [...issuerFields];
                            next[idx].label = e.target.value;
                            setIssuerFields(next);
                          }} 
                          className="bg-white/5 border-white/10 h-7 text-xs text-white w-24 shrink-0" 
                        />
                        <Input 
                          placeholder="Value" 
                          value={field.value} 
                          onChange={(e) => {
                            const next = [...issuerFields];
                            next[idx].value = e.target.value;
                            setIssuerFields(next);
                          }} 
                          className="bg-white/5 border-white/10 h-7 text-xs text-white flex-1" 
                        />
                        <button
                          type="button"
                          onClick={() => setIssuerFields(issuerFields.filter((_, i) => i !== idx))}
                          className="p-1 text-white/40 hover:text-rose-400"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: Payment & Terms */}
            {activeTab === "payment" && (
              <div className="space-y-4">
                {/* Payment Methods */}
                <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-white uppercase tracking-wider font-['Samsung_Sharp_Sans'] flex items-center gap-1.5">
                      <CreditCard className="h-3.5 w-3.5 text-[#3DDC97]" /> Payment Instructions
                    </label>
                    <Input 
                      value={paymentHeading} 
                      onChange={e => setPaymentHeading(e.target.value)} 
                      className="bg-white/10 border-white/15 h-6 text-[11px] text-white w-28 text-right px-2" 
                      placeholder="Heading Label"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] text-muted-foreground block mb-0.5">Method Type / Name</label>
                    <Input 
                      value={paymentMethodName} 
                      onChange={e => setPaymentMethodName(e.target.value)} 
                      className="bg-white/5 border-white/10 text-xs h-8 text-white" 
                      placeholder="e.g. Bank Transfer, Wire, PayPal"
                    />
                  </div>

                  {/* Payment Key-Values (Bank, IBAN, Account No, Routing #, etc.) */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                      <span>Payment Fields (Bank Name, Account #, IBAN, etc.)</span>
                      <button
                        type="button"
                        onClick={() => setPaymentFields([...paymentFields, { id: `pf-${Date.now()}`, label: "Account No", value: "" }])}
                        className="text-[#3DDC97] hover:underline flex items-center gap-0.5 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" /> Add Detail
                      </button>
                    </div>

                    {paymentFields.map((field, idx) => (
                      <div key={field.id} className="flex items-center gap-1.5">
                        <Input 
                          placeholder="Label (e.g. IBAN)" 
                          value={field.label} 
                          onChange={(e) => {
                            const next = [...paymentFields];
                            next[idx].label = e.target.value;
                            setPaymentFields(next);
                          }} 
                          className="bg-white/5 border-white/10 h-7 text-xs text-white w-28 shrink-0" 
                        />
                        <Input 
                          placeholder="Value (e.g. 08573230001106)" 
                          value={field.value} 
                          onChange={(e) => {
                            const next = [...paymentFields];
                            next[idx].value = e.target.value;
                            setPaymentFields(next);
                          }} 
                          className="bg-white/5 border-white/10 h-7 text-xs text-white flex-1" 
                        />
                        <button
                          type="button"
                          onClick={() => setPaymentFields(paymentFields.filter((_, i) => i !== idx))}
                          className="p-1 text-white/40 hover:text-rose-400"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Terms and Notes */}
                <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/10 space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] text-white font-['Samsung_Sharp_Sans'] font-semibold">Terms & Policy</label>
                      <Input value={termsHeading} onChange={e => setTermsHeading(e.target.value)} className="bg-white/10 border-white/15 h-5 text-[10px] text-white w-28 text-right px-1.5" />
                    </div>
                    <Textarea value={paymentTerms} onChange={e => setPaymentTerms(e.target.value)} className="bg-white/5 border-white/10 text-xs min-h-[44px] text-white resize-none" />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] text-white font-['Samsung_Sharp_Sans'] font-semibold">Notes / Thank You</label>
                      <Input value={notesHeading} onChange={e => setNotesHeading(e.target.value)} className="bg-white/10 border-white/15 h-5 text-[10px] text-white w-28 text-right px-1.5" />
                    </div>
                    <Textarea value={notesContent} onChange={e => setNotesContent(e.target.value)} className="bg-white/5 border-white/10 text-xs min-h-[44px] text-white resize-none" />
                  </div>
                </div>

                {/* Authorization & Status */}
                <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/10 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-muted-foreground block mb-0.5">Status Label</label>
                      <Input value={statusLabel} onChange={e => setStatusLabel(e.target.value)} className="bg-white/5 border-white/10 text-xs h-8 text-white" />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground block mb-0.5">Authorized Signer</label>
                      <Input value={authorizedBy} onChange={e => setAuthorizedBy(e.target.value)} className="bg-white/5 border-white/10 text-xs h-8 text-white" />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: Items & Calculations */}
            {activeTab === "items" && (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-white uppercase tracking-wider font-['Samsung_Sharp_Sans'] flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-[#3DDC97]" /> Line Items
                  </label>
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    className="h-6 px-2 text-xs text-[#3DDC97] hover:bg-[#3DDC97]/10 cursor-pointer" 
                    onClick={() => setItems([...items, { id: crypto.randomUUID(), description: "", quantity: 1, price: 0 }])}
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" /> Add Item
                  </Button>
                </div>

                <div className="space-y-2 max-h-56 overflow-y-auto pr-1 custom-scrollbar">
                  {items.map((item, idx) => (
                    <div key={item.id} className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5 space-y-2">
                      <Input 
                        placeholder="Item description / scope..." 
                        value={item.description} 
                        onChange={(e) => { const n = [...items]; n[idx].description = e.target.value; setItems(n); }} 
                        className="bg-white/5 border-white/10 h-7 text-xs text-white" 
                      />
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1.5 flex-1">
                          <span className="text-[10px] text-muted-foreground">Qty</span>
                          <Input 
                            type="number" 
                            value={item.quantity} 
                            onChange={(e) => { const n = [...items]; n[idx].quantity = Number(e.target.value); setItems(n); }} 
                            className="bg-white/5 border-white/10 h-7 text-xs text-white px-2" 
                          />
                        </div>
                        <div className="flex items-center gap-1.5 flex-1">
                          <span className="text-[10px] text-muted-foreground">Price</span>
                          <Input 
                            type="number" 
                            value={item.price} 
                            onChange={(e) => { const n = [...items]; n[idx].price = Number(e.target.value); setItems(n); }} 
                            className="bg-white/5 border-white/10 h-7 text-xs text-white px-2" 
                          />
                        </div>
                        {items.length > 1 && (
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-7 w-7 text-rose-400 hover:bg-rose-400/10 cursor-pointer" 
                            onClick={() => setItems(items.filter((_, i) => i !== idx))}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Tax % */}
                <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/10 flex items-center justify-between">
                  <div>
                    <label className="text-xs text-white font-semibold block">Tax / VAT Percentage</label>
                    <span className="text-[10px] text-muted-foreground">Automatically computed on subtotal</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Input 
                      type="number" 
                      value={taxPercent} 
                      onChange={(e) => setTaxPercent(Number(e.target.value) || 0)} 
                      className="w-16 bg-white/5 border-white/10 h-7 text-xs text-white text-right px-2" 
                      placeholder="0"
                    />
                    <span className="text-xs text-muted-foreground">%</span>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: Custom Headings & Column Labels */}
            {activeTab === "labels" && (
              <div className="space-y-3">
                <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/10 space-y-2.5">
                  <label className="text-xs font-bold text-white uppercase tracking-wider font-['Samsung_Sharp_Sans'] flex items-center gap-1.5">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-[#3DDC97]" /> Table Column Headers
                  </label>
                  
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-muted-foreground block mb-0.5">Index Column</label>
                      <Input value={colNumberLabel} onChange={e => setColNumberLabel(e.target.value)} className="bg-white/5 border-white/10 text-xs h-7 text-white" />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground block mb-0.5">Description Column</label>
                      <Input value={colDescLabel} onChange={e => setColDescLabel(e.target.value)} className="bg-white/5 border-white/10 text-xs h-7 text-white" />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground block mb-0.5">Quantity / Hours Column</label>
                      <Input value={colQtyLabel} onChange={e => setColQtyLabel(e.target.value)} className="bg-white/5 border-white/10 text-xs h-7 text-white" />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground block mb-0.5">Unit Price / Rate Column</label>
                      <Input value={colPriceLabel} onChange={e => setColPriceLabel(e.target.value)} className="bg-white/5 border-white/10 text-xs h-7 text-white" />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] text-muted-foreground block mb-0.5">Row Total Column</label>
                    <Input value={colTotalLabel} onChange={e => setColTotalLabel(e.target.value)} className="bg-white/5 border-white/10 text-xs h-7 text-white" />
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/10 space-y-2.5">
                  <label className="text-xs font-bold text-white uppercase tracking-wider font-['Samsung_Sharp_Sans'] flex items-center gap-1.5">
                    <PenTool className="h-3.5 w-3.5 text-[#3DDC97]" /> Summary & Total Labels
                  </label>
                  
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] text-muted-foreground block mb-0.5">Subtotal Label</label>
                      <Input value={subtotalLabel} onChange={e => setSubtotalLabel(e.target.value)} className="bg-white/5 border-white/10 text-xs h-7 text-white" />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground block mb-0.5">Tax Label</label>
                      <Input value={taxLabel} onChange={e => setTaxLabel(e.target.value)} className="bg-white/5 border-white/10 text-xs h-7 text-white" />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground block mb-0.5">Total Label</label>
                      <Input value={totalLabel} onChange={e => setTotalLabel(e.target.value)} className="bg-white/5 border-white/10 text-xs h-7 text-white" />
                    </div>
                  </div>
                </div>
              </div>
            )}

          </div>

          {/* Desktop Real-Time Live Preview Pane */}
          <div className={`flex-1 bg-[#131715] relative p-4 sm:p-6 lg:p-8 flex flex-col items-center overflow-auto custom-scrollbar ${mode === "page" ? "min-h-[700px]" : "h-full"}`}>
            {/* Preview Zoom Controls */}
            <div className="sticky top-0 z-20 mb-4 flex items-center gap-1.5 liquid-glass rounded-full px-2 py-1 shadow-lg">
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
                className="press h-7 w-7 rounded-full inline-flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewZoom(1)}
                className="px-2 text-[11px] font-mono font-bold text-white/85 hover:text-[#3DDC97] tabular-nums cursor-pointer"
                title="Reset Zoom to 100%"
              >
                {Math.round(previewZoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
                className="press h-7 w-7 rounded-full inline-flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>

            <div
              ref={printRef}
              style={{ transform: `scale(${previewZoom})` }}
              className="origin-top transition-transform duration-200 shadow-2xl"
            >
              {renderActiveDocument(false)}
            </div>
          </div>
        </div>
    </>
  );

  if (mode === "page") {
    return (
      <div className="rounded-[26px] border border-white/10 bg-[#090d0b] text-white overflow-hidden flex flex-col min-h-[calc(100vh-130px)] shadow-2xl">
        {/* Clean Full-Page Studio Header */}
        <div className="p-4 sm:px-6 sm:py-4 border-b border-white/10 shrink-0 bg-[#0c100e] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {onBack && (
              <Button
                type="button"
                variant="ghost"
                onClick={onBack}
                className="liquid-glass press rounded-full h-9 px-3.5 text-xs text-white/85 hover:text-white gap-1.5 border-0 shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Invoices
              </Button>
            )}
            <h1 className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-lg sm:text-xl text-white tracking-tight">
              Invoice Studio
            </h1>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <Button
              onClick={handlePrint}
              variant="ghost"
              className="liquid-glass press text-white gap-1.5 h-9 px-4 text-xs rounded-full border-0 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 text-white/75" /> Print
            </Button>
            <Button
              onClick={handleDownloadPdf}
              disabled={isGenerating}
              className="press bg-[#3DDC97] text-black hover:bg-[#3DDC97]/90 font-bold gap-1.5 h-9 px-4 text-xs shadow-[0_0_20px_rgba(61,220,151,0.25)] rounded-full cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" /> {isGenerating ? "Rendering..." : "Download PDF"}
            </Button>
          </div>
        </div>

        {studioSplitBody}
        {savePresetDialog}
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button 
          variant="outline" 
          size="sm" 
          className="gap-1.5 bg-white/5 border-white/10 hover:border-[#3DDC97]/40 hover:bg-[#3DDC97]/10 text-white transition-all text-xs font-sans rounded-lg cursor-pointer"
        >
          <FileText className="h-3.5 w-3.5 text-[#3DDC97]" /> PDF Studio
        </Button>
      </DialogTrigger>
      
      <DialogContent className="max-w-[1420px] w-[97vw] bg-[#090d0b] border-white/10 text-white max-h-[94vh] h-[94vh] overflow-hidden flex flex-col p-0 rounded-2xl shadow-2xl">
        {/* Modal Header */}
        <DialogHeader className="p-4 sm:p-5 border-b border-white/10 shrink-0 bg-black/40 backdrop-blur-md flex flex-row items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-[#3DDC97]/10 border border-[#3DDC97]/25 flex items-center justify-center text-[#3DDC97]">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-base sm:text-lg text-white flex items-center gap-2">
                <span>Invoice Studio & Preset Manager</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#3DDC97]/15 border border-[#3DDC97]/30 text-[#3DDC97]">
                  v0.35 Pro
                </span>
              </DialogTitle>
              <p className="text-xs text-muted-foreground font-['Questrial',_sans-serif]">
                Full custom headings, line-by-line custom fields, and cross-device presets.
              </p>
            </div>
          </div>

          {/* Top Quick Actions */}
          <div className="flex items-center gap-2">
            <Button 
              onClick={handlePrint} 
              variant="outline" 
              className="bg-white/5 border-white/10 hover:bg-white/10 text-white gap-1.5 h-9 text-xs rounded-xl cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 text-white/70" /> Print
            </Button>
            <Button 
              onClick={handleDownloadPdf} 
              disabled={isGenerating} 
              className="bg-[#3DDC97] text-black hover:bg-[#3DDC97]/90 font-bold gap-1.5 h-9 text-xs shadow-[0_0_20px_rgba(61,220,151,0.25)] rounded-xl cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" /> {isGenerating ? "Rendering..." : "Download PDF"}
            </Button>
          </div>
        </DialogHeader>

        {studioSplitBody}
        {savePresetDialog}
      </DialogContent>
    </Dialog>
  );
}
