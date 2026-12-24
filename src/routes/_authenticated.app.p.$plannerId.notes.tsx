import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useState, useEffect, useRef, useMemo } from "react";
import { 
  Plus, 
  Trash2, 
  StickyNote, 
  Save, 
  CheckCircle2, 
  Clock, 
  WifiOff, 
  Search, 
  Pin, 
  Copy, 
  Download, 
  Bold, 
  Italic, 
  List, 
  ListOrdered, 
  CheckSquare, 
  Code, 
  Heading1, 
  Heading2, 
  Quote, 
  ChevronLeft, 
  Tag, 
  FileText, 
  Eye,
  Edit3,
  ExternalLink,
  Check,
  PanelLeftClose,
  PanelLeftOpen,
  PanelLeft,
  Maximize2,
  Loader2
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { LiquidGlassSegmented } from "@/components/ui/liquid-glass-pills";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { toast } from "sonner";

type NoteCategory = "general" | "strategy" | "finance" | "meeting" | "todo";

type Note = { 
  id: string; 
  title: string | null; 
  content: string | null; 
  updated_at: string; 
  planner_id?: string; 
  user_id?: string;
  is_pinned?: boolean;
  category?: NoteCategory;
};

const CATEGORIES: { id: NoteCategory; label: string; color: string }[] = [
  { id: "general", label: "General", color: "text-white/60" },
  { id: "strategy", label: "Strategy", color: "text-emerald-400" },
  { id: "finance", label: "Finance", color: "text-[#3DDC97]" },
  { id: "meeting", label: "Meeting", color: "text-sky-400" },
  { id: "todo", label: "To-Do List", color: "text-amber-400" },
];

function NotesPage() {
  const { plannerId } = Route.useParams();
  const qc = useQueryClient();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [saveStatus, setSaveStatus] = useState<"synced" | "saving" | "offline">("synced");
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState<NoteCategory>("general");
  const [isPinned, setIsPinned] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  // Filter & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTagFilter, setSelectedTagFilter] = useState<string>("all");
  
  // Sidebar State: Collapsible/Openable on Desktop
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // Mobile View State: "list" vs "editor"
  const [mobileView, setMobileView] = useState<"list" | "editor">("list");

  // Mode: "edit" vs "preview"
  const [viewMode, setViewMode] = useState<"edit" | "preview">("edit");

  // Fetch Notes (with local offline fallback)
  const { data: rawNotes = [], isLoading: isNotesLoading } = useQuery({
    queryKey: ["notes", plannerId],
    queryFn: async () => {
      try {
        const { data, error } = await supabase
          .from("notes")
          .select("*")
          .eq("planner_id", plannerId)
          .order("updated_at", { ascending: false });
        if (error) throw error;

        // Merge with local pinned & category metadata
        const localMeta = JSON.parse(localStorage.getItem(`capient_notes_meta_${plannerId}`) || "{}");
        const merged = (data || []).map((n: any) => ({
          ...n,
          is_pinned: localMeta[n.id]?.is_pinned ?? false,
          category: localMeta[n.id]?.category ?? "general",
        })) as Note[];

        localStorage.setItem(`capient_notes_${plannerId}`, JSON.stringify(merged));
        return merged;
      } catch (e) {
        setSaveStatus("offline");
        const local = localStorage.getItem(`capient_notes_${plannerId}`);
        return local ? (JSON.parse(local) as Note[]) : [];
      }
    },
  });

  const notes = rawNotes;

  // Auto-select first note on initial load
  useEffect(() => {
    if (notes.length > 0 && !activeNoteId) {
      const first = notes[0];
      setActiveNoteId(first.id);
      setTitle(first.title || "");
      setContent(first.content || "");
      setCategory(first.category || "general");
      setIsPinned(first.is_pinned || false);
    }
  }, [notes, activeNoteId]);

  // Handle Note selection
  const selectNote = (note: Note) => {
    setActiveNoteId(note.id);
    setTitle(note.title || "");
    setContent(note.content || "");
    setCategory(note.category || "general");
    setIsPinned(note.is_pinned || false);
    setMobileView("editor");
  };

  // Auto-Save Note Mutation (Offline First)
  const saveNoteMutation = useMutation({
    mutationFn: async ({ 
      noteId, 
      newTitle, 
      newContent, 
      newCategory, 
      newPinned 
    }: { 
      noteId: string; 
      newTitle: string; 
      newContent: string;
      newCategory?: NoteCategory;
      newPinned?: boolean;
    }) => {
      setSaveStatus("saving");
      const updatedAt = new Date().toISOString();

      // Save metadata (pinned & category) locally
      const localMeta = JSON.parse(localStorage.getItem(`capient_notes_meta_${plannerId}`) || "{}");
      localMeta[noteId] = {
        is_pinned: newPinned ?? isPinned,
        category: newCategory ?? category,
      };
      localStorage.setItem(`capient_notes_meta_${plannerId}`, JSON.stringify(localMeta));

      // 1. Update local cache & localStorage immediately for instant feedback
      const localNotes = (notes.length > 0 ? notes : JSON.parse(localStorage.getItem(`capient_notes_${plannerId}`) || "[]")) as Note[];
      const updatedLocal = localNotes.map((n) =>
        n.id === noteId ? { 
          ...n, 
          title: newTitle, 
          content: newContent, 
          category: newCategory ?? n.category,
          is_pinned: newPinned ?? n.is_pinned,
          updated_at: updatedAt 
        } : n
      );
      localStorage.setItem(`capient_notes_${plannerId}`, JSON.stringify(updatedLocal));
      qc.setQueryData(["notes", plannerId], updatedLocal);

      // 2. Persist to Supabase
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          await supabase.from("notes").upsert({
            id: noteId,
            planner_id: plannerId,
            user_id: user.id,
            title: newTitle,
            content: newContent,
            updated_at: updatedAt,
          });
        }
        setSaveStatus("synced");
      } catch (e) {
        console.warn("Saved note offline in localStorage", e);
        setSaveStatus("offline");
      }
    },
  });

  // Debounced auto-save when title or content changes
  useEffect(() => {
    if (!activeNoteId) return;
    const active = notes.find((n) => n.id === activeNoteId);
    if (!active) return;
    if (active.title === title && active.content === content && active.category === category && active.is_pinned === isPinned) return;

    const timer = setTimeout(() => {
      saveNoteMutation.mutate({ 
        noteId: activeNoteId, 
        newTitle: title, 
        newContent: content,
        newCategory: category,
        newPinned: isPinned
      });
    }, 400);

    return () => clearTimeout(timer);
  }, [title, content, category, isPinned, activeNoteId]);

  // Create New Note
  const createNewNote = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    const newNote: Note = {
      id: crypto.randomUUID(),
      planner_id: plannerId,
      user_id: user?.id,
      title: "Untitled Memo",
      content: "",
      category: "general",
      is_pinned: false,
      updated_at: new Date().toISOString(),
    };

    const updated = [newNote, ...notes];
    localStorage.setItem(`capient_notes_${plannerId}`, JSON.stringify(updated));
    qc.setQueryData(["notes", plannerId], updated);
    
    setActiveNoteId(newNote.id);
    setTitle("Untitled Memo");
    setContent("");
    setCategory("general");
    setIsPinned(false);
    setViewMode("edit");
    setMobileView("editor");

    try {
      if (user) {
        await supabase.from("notes").insert({
          id: newNote.id,
          planner_id: plannerId,
          user_id: user.id,
          title: "Untitled Memo",
          content: "",
          updated_at: newNote.updated_at,
        });
      }
    } catch (e) {}
  };

  // Delete Note
  const confirmDeleteNote = async (id: string) => {
    try {
      await supabase.from("notes").delete().eq("id", id);
    } catch (e) {}

    const updated = notes.filter((n) => n.id !== id);
    localStorage.setItem(`capient_notes_${plannerId}`, JSON.stringify(updated));
    qc.setQueryData(["notes", plannerId], updated);

    if (activeNoteId === id) {
      if (updated.length > 0) {
        selectNote(updated[0]);
      } else {
        setActiveNoteId(null);
        setTitle("");
        setContent("");
        setMobileView("list");
      }
    }
    setDeleteTargetId(null);
    toast.success("Note removed from workspace");
  };

  // Pin Toggle
  const togglePin = (noteId: string, currentPin: boolean) => {
    const nextPin = !currentPin;
    if (activeNoteId === noteId) setIsPinned(nextPin);
    
    const localMeta = JSON.parse(localStorage.getItem(`capient_notes_meta_${plannerId}`) || "{}");
    localMeta[noteId] = { ...(localMeta[noteId] || {}), is_pinned: nextPin };
    localStorage.setItem(`capient_notes_meta_${plannerId}`, JSON.stringify(localMeta));

    const updated = notes.map((n) => n.id === noteId ? { ...n, is_pinned: nextPin } : n);
    localStorage.setItem(`capient_notes_${plannerId}`, JSON.stringify(updated));
    qc.setQueryData(["notes", plannerId], updated);
    
    toast.success(nextPin ? "Note pinned to top" : "Note unpinned");
  };

  // Robust Formatting Insertion (Guaranteed selection preservation & wrapping)
  const applyFormat = (type: "bold" | "italic" | "h1" | "h2" | "todo" | "bullet" | "code" | "quote") => {
    if (viewMode === "preview") setViewMode("edit");

    const el = textareaRef.current;
    if (!el) return;

    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const currentVal = content;
    const selectedText = currentVal.substring(start, end);

    let prefix = "";
    let suffix = "";
    let defaultPlaceholder = "";
    let isLinePrefix = false;

    switch (type) {
      case "bold":
        prefix = "**";
        suffix = "**";
        defaultPlaceholder = "Bold Text";
        break;
      case "italic":
        prefix = "*";
        suffix = "*";
        defaultPlaceholder = "Italic Text";
        break;
      case "h1":
        prefix = "# ";
        defaultPlaceholder = "Heading 1";
        isLinePrefix = true;
        break;
      case "h2":
        prefix = "## ";
        defaultPlaceholder = "Heading 2";
        isLinePrefix = true;
        break;
      case "todo":
        prefix = "- [ ] ";
        defaultPlaceholder = "New Task";
        isLinePrefix = true;
        break;
      case "bullet":
        prefix = "• ";
        defaultPlaceholder = "List item";
        isLinePrefix = true;
        break;
      case "code":
        prefix = selectedText.includes("\n") ? "```\n" : "`";
        suffix = selectedText.includes("\n") ? "\n```" : "`";
        defaultPlaceholder = "code";
        break;
      case "quote":
        prefix = "> ";
        defaultPlaceholder = "Quote";
        isLinePrefix = true;
        break;
    }

    let newContent = "";
    let newCursorStart = start;
    let newCursorEnd = end;

    if (isLinePrefix) {
      const lastNewline = currentVal.lastIndexOf("\n", start - 1);
      const lineStart = lastNewline === -1 ? 0 : lastNewline + 1;
      
      if (selectedText.length > 0) {
        newContent = currentVal.substring(0, lineStart) + prefix + currentVal.substring(lineStart);
        newCursorStart = start + prefix.length;
        newCursorEnd = end + prefix.length;
      } else {
        newContent = currentVal.substring(0, lineStart) + prefix + defaultPlaceholder + currentVal.substring(lineStart);
        newCursorStart = lineStart + prefix.length;
        newCursorEnd = newCursorStart + defaultPlaceholder.length;
      }
    } else {
      if (selectedText.length > 0) {
        newContent = currentVal.substring(0, start) + prefix + selectedText + suffix + currentVal.substring(end);
        newCursorStart = start + prefix.length;
        newCursorEnd = end + prefix.length;
      } else {
        newContent = currentVal.substring(0, start) + prefix + defaultPlaceholder + suffix + currentVal.substring(end);
        newCursorStart = start + prefix.length;
        newCursorEnd = newCursorStart + defaultPlaceholder.length;
      }
    }

    setContent(newContent);

    requestAnimationFrame(() => {
      if (el) {
        el.focus();
        el.setSelectionRange(newCursorStart, newCursorEnd);
      }
    });
  };

  // Toggle todo item in preview mode
  const handleToggleTodo = (lineIndex: number) => {
    const lines = content.split("\n");
    if (lines[lineIndex]) {
      if (lines[lineIndex].includes("- [ ]")) {
        lines[lineIndex] = lines[lineIndex].replace("- [ ]", "- [x]");
      } else if (lines[lineIndex].includes("- [x]")) {
        lines[lineIndex] = lines[lineIndex].replace("- [x]", "- [ ]");
      }
      setContent(lines.join("\n"));
    }
  };

  // Copy Note to Clipboard
  const handleCopyNote = () => {
    if (!content && !title) return;
    const fullText = `${title}\n\n${content}`;
    navigator.clipboard.writeText(fullText);
    toast.success("Note copied to clipboard");
  };

  // Export Note as Markdown or TXT
  const handleExportNote = (format: "md" | "txt") => {
    const fullText = `# ${title || "Untitled"}\n\n${content}`;
    const blob = new Blob([fullText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(title || "untitled_note").toLowerCase().replace(/[^a-z0-9]/g, "_")}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Note exported as .${format}`);
  };

  // Filter & Sort Notes (Pinned first, then latest updated)
  const filteredNotes = notes
    .filter((n) => {
      const matchesSearch = (n.title || "").toLowerCase().includes(searchQuery.toLowerCase()) || 
                            (n.content || "").toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchesSearch) return false;
      if (selectedTagFilter === "pinned") return n.is_pinned;
      if (selectedTagFilter !== "all") return n.category === selectedTagFilter;
      return true;
    })
    .sort((a, b) => {
      if (a.is_pinned && !b.is_pinned) return -1;
      if (!a.is_pinned && b.is_pinned) return 1;
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });

  // Calculate note statistics
  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const charCount = content.length;
  const readingTime = Math.ceil(wordCount / 200);

  // Markdown Visual Parser for Preview Mode
  const renderedLines = useMemo(() => {
    if (!content) return [];
    return content.split("\n").map((line, idx) => {
      if (line.startsWith("# ")) {
        return <h1 key={idx} className="text-2xl sm:text-3xl font-['Samsung_Sharp_Sans'] font-bold text-white mt-4 mb-2 tracking-tight">{line.slice(2)}</h1>;
      }
      if (line.startsWith("## ")) {
        return <h2 key={idx} className="text-xl sm:text-2xl font-['Samsung_Sharp_Sans'] font-bold text-white/95 mt-3 mb-1.5 tracking-tight">{line.slice(3)}</h2>;
      }
      if (line.startsWith("### ")) {
        return <h3 key={idx} className="text-lg font-['Samsung_Sharp_Sans'] font-bold text-[#3DDC97] mt-2 mb-1">{line.slice(4)}</h3>;
      }
      if (line.trim().startsWith("- [ ]")) {
        const text = line.replace("- [ ]", "").trim();
        return (
          <div key={idx} onClick={() => handleToggleTodo(idx)} className="flex items-center gap-2.5 py-1 text-white/90 cursor-pointer group hover:text-white">
            <div className="h-4 w-4 rounded border border-white/30 group-hover:border-[#3DDC97] flex items-center justify-center transition-colors bg-white/5" />
            <span className="text-sm font-['Questrial']">{text}</span>
          </div>
        );
      }
      if (line.trim().startsWith("- [x]") || line.trim().startsWith("- [X]")) {
        const text = line.replace(/- \[[xX]\]/, "").trim();
        return (
          <div key={idx} onClick={() => handleToggleTodo(idx)} className="flex items-center gap-2.5 py-1 text-white/40 cursor-pointer line-through">
            <div className="h-4 w-4 rounded bg-[#3DDC97] text-black flex items-center justify-center">
              <Check className="h-3 w-3 stroke-[3]" />
            </div>
            <span className="text-sm font-['Questrial']">{text}</span>
          </div>
        );
      }
      if (line.trim().startsWith("• ") || line.trim().startsWith("- ") || line.trim().startsWith("* ")) {
        const text = line.replace(/^[•\-\*]\s*/, "");
        return (
          <div key={idx} className="flex items-start gap-2.5 py-0.5 text-white/90 text-sm font-['Questrial'] pl-2">
            <span className="text-[#3DDC97] font-bold mt-1">•</span>
            <span>{text}</span>
          </div>
        );
      }
      if (line.startsWith("> ")) {
        return (
          <blockquote key={idx} className="border-l-2 border-[#3DDC97] pl-3 py-1 my-1 text-white/70 italic text-sm font-['Questrial'] bg-white/[0.02]">
            {line.slice(2)}
          </blockquote>
        );
      }
      if (line.startsWith("```")) {
        return null;
      }
      if (!line.trim()) {
        return <div key={idx} className="h-3" />;
      }

      const parseInline = (str: string) => {
        const parts = str.split(/(\*\*.*?\*\*|\*.*?\*|`.*?`)/g);
        return parts.map((part, pIdx) => {
          if (part.startsWith("**") && part.endsWith("**")) {
            return <strong key={pIdx} className="font-bold text-white">{part.slice(2, -2)}</strong>;
          }
          if (part.startsWith("*") && part.endsWith("*")) {
            return <em key={pIdx} className="italic text-white/80">{part.slice(1, -1)}</em>;
          }
          if (part.startsWith("`") && part.endsWith("`")) {
            return <code key={pIdx} className="px-1.5 py-0.5 rounded bg-white/10 text-[#3DDC97] font-mono text-xs">{part.slice(1, -1)}</code>;
          }
          return part;
        });
      };

      return (
        <p key={idx} className="text-sm font-['Questrial'] text-white/85 leading-relaxed">
          {parseInline(line)}
        </p>
      );
    });
  }, [content]);

  return (
    <div className="space-y-4 sm:space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="font-['Samsung_Sharp_Sans',_sans-serif] text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <span className="liquid-glass h-9 w-9 rounded-2xl inline-flex items-center justify-center shrink-0">
              <StickyNote className="h-4.5 w-4.5 text-[#3DDC97]" />
            </span>
            Workspace Notes & Memos
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 font-['Questrial',_sans-serif]">
            Capture financial strategy, meeting notes, and executive scratchpads with real-time cloud sync.
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 self-start sm:self-auto">
          {/* Cloud Sync Status Indicator */}
          <div className="liquid-glass flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-['Questrial'] text-muted-foreground">
            {saveStatus === "saving" && (
              <>
                <Clock className="h-3.5 w-3.5 text-amber-400 animate-spin" />
                <span className="text-amber-300">Saving...</span>
              </>
            )}
            {saveStatus === "synced" && (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-[#3DDC97]" />
                <span className="text-white/85">Synced to cloud</span>
              </>
            )}
            {saveStatus === "offline" && (
              <>
                <WifiOff className="h-3.5 w-3.5 text-amber-400" />
                <span className="text-amber-400">Offline mode</span>
              </>
            )}
          </div>

          <Button 
            onClick={createNewNote} 
            className="press bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-['Samsung_Sharp_Sans'] font-bold text-xs gap-2 rounded-full px-4 h-9 transition-all cursor-pointer"
          >
            <Plus className="h-4 w-4" /> New Note
          </Button>
        </div>
      </div>

      {/* Mobile Top Segmented View Switcher */}
      <LiquidGlassSegmented
        layoutId="notesMobileViewPill"
        value={mobileView}
        onChange={(v) => {
          if (v === "editor" && notes.length > 0 && !activeNoteId) {
            selectNote(notes[0]);
          }
          setMobileView(v);
        }}
        fullWidthButtons
        className="lg:hidden flex w-full"
        buttonClassName="py-2 font-['Samsung_Sharp_Sans'] font-bold"
        options={[
          {
            id: "list",
            label: `All Memos (${notes.length})`,
            icon: <FileText className="h-4 w-4" />,
          },
          {
            id: "editor",
            label: activeNoteId ? "Active Editor" : "Open Editor",
            icon: <Edit3 className="h-4 w-4" />,
          },
        ]}
      />

      {/* ======================================================== */}
      {/* 1. MOBILE-ONLY VIEW (Guaranteed 100% visible & accessible on phone) */}
      {/* ======================================================== */}
      <div className="block lg:hidden">
        {mobileView === "list" ? (
          /* Mobile Memos List */
          <div className="rounded-[26px] border border-white/10 bg-[#0c100e] p-4 shadow-2xl space-y-3">
            {/* Search Bar */}
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input 
                placeholder="Search notes & memos..." 
                value={searchQuery} 
                onChange={(e) => setSearchQuery(e.target.value)} 
                className="bg-white/[0.04] border-white/10 rounded-full pl-9 h-9 text-xs text-white placeholder:text-muted-foreground/60 w-full focus-visible:ring-[#3DDC97]/40"
              />
            </div>

            {/* Category / Pinned Filter Pills */}
            <LiquidGlassSegmented
              layoutId="notesMobileCatPill"
              value={selectedTagFilter}
              onChange={setSelectedTagFilter}
              scrollable
              className="w-full"
              buttonClassName="px-3 py-1.5 font-['Samsung_Sharp_Sans'] font-bold"
              options={[
                { id: "all", label: "All" },
                { id: "pinned", label: "Pinned" },
                { id: "strategy", label: "Strategy" },
                { id: "finance", label: "Finance" },
                { id: "meeting", label: "Meeting" },
                { id: "todo", label: "To-Do" },
              ]}
            />

            {/* Mobile Note Cards List */}
            <div className="space-y-2.5 pt-1">
              {isNotesLoading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <div key={idx} className="p-4 rounded-[22px] bg-white/[0.025] border border-white/10 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <Skeleton className="h-4 w-20 rounded-full" />
                      <Skeleton className="h-3 w-16 rounded-md" />
                    </div>
                    <Skeleton className="h-4 w-2/3 rounded-md" />
                    <Skeleton className="h-3 w-full rounded-md" />
                  </div>
                ))
              ) : filteredNotes.length === 0 ? (
                <div className="py-16 text-center text-xs text-muted-foreground font-['Questrial']">
                  <div className="liquid-glass h-12 w-12 rounded-2xl mx-auto mb-3 flex items-center justify-center">
                    <StickyNote className="h-5 w-5 text-white/40" />
                  </div>
                  <p>No notes matching your search.</p>
                </div>
              ) : (
                filteredNotes.map((n) => {
                  const isActive = n.id === activeNoteId;
                  const catObj = CATEGORIES.find(c => c.id === n.category) || CATEGORIES[0];

                  return (
                    <div
                      key={n.id}
                      onClick={() => selectNote(n)}
                      className={`p-4 rounded-[22px] cursor-pointer transition-all border relative flex flex-col justify-between font-sans ${
                        isActive
                          ? "bg-white/[0.06] border-white/25 text-white shadow-xl"
                          : "bg-white/[0.025] border-white/10 hover:bg-white/[0.04] hover:border-white/20 text-muted-foreground hover:text-white"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            {n.is_pinned && (
                              <Pin className="h-3 w-3 text-[#3DDC97] shrink-0" />
                            )}
                            <span className={`liquid-glass px-2.5 py-0.5 rounded-full text-[10px] font-mono tracking-wider uppercase ${catObj.color} font-semibold`}>
                              {catObj.label}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                togglePin(n.id, !!n.is_pinned);
                              }}
                              className={`liquid-glass press h-7 w-7 rounded-full flex items-center justify-center transition-colors ${n.is_pinned ? "text-[#3DDC97]" : "text-white/60 hover:text-white"}`}
                              title={n.is_pinned ? "Unpin Note" : "Pin Note"}
                            >
                              <Pin className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteTargetId(n.id);
                              }}
                              className="liquid-glass press h-7 w-7 rounded-full flex items-center justify-center text-white/60 hover:text-rose-400 transition-colors"
                              title="Delete Note"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <h4 className="text-base font-bold font-['Samsung_Sharp_Sans'] text-white truncate mt-2">
                          {n.title || "Untitled Memo"}
                        </h4>

                        <p className="text-xs text-muted-foreground/80 line-clamp-2 mt-1 font-['Questrial'] leading-relaxed">
                          {n.content ? n.content.replace(/[#*`_\[\]]/g, "") : "Empty note..."}
                        </p>

                        <div className="mt-3 pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-muted-foreground/60 font-['Questrial']">
                          <span>{formatDate(n.updated_at)}</span>
                          <span className="font-mono">{n.content ? `${n.content.trim().split(/\s+/).length} words` : "0 words"}</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs text-muted-foreground font-['Questrial'] px-1">
              <span>{notes.length} Total Notes</span>
              <span>{notes.filter(n => n.is_pinned).length} Pinned</span>
            </div>
          </div>
        ) : (
          /* Mobile Full-Screen Editor */
          <div className="rounded-[26px] border border-white/10 bg-[#0c100e] p-4 shadow-2xl space-y-3.5">
            {activeNoteId ? (
              <div className="space-y-3">
                {/* Mobile Editor Header Bar */}
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => setMobileView("list")} 
                    className="liquid-glass press h-8 px-3 text-[#3DDC97] hover:text-[#3DDC97] text-xs font-['Samsung_Sharp_Sans'] font-bold gap-1 rounded-full cursor-pointer border-0 bg-transparent hover:bg-transparent"
                  >
                    <ChevronLeft className="h-4 w-4" /> All Notes
                  </Button>

                  <div className="flex items-center gap-1.5">
                    <Select value={category} onValueChange={(v: NoteCategory) => setCategory(v)}>
                      <SelectTrigger className="liquid-glass border-0 rounded-full text-xs h-8 text-white w-28 font-['Samsung_Sharp_Sans'] font-medium px-3">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="liquid-glass-dropdown border-white/10 text-white text-xs !rounded-[22px] p-1">
                        {CATEGORIES.map((cat) => (
                          <SelectItem key={cat.id} value={cat.id} className="rounded-xl">
                            <span className={cat.color}>{cat.label}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <button
                      type="button"
                      onClick={() => setIsPinned(!isPinned)}
                      className={`liquid-glass press h-8 w-8 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                        isPinned 
                          ? "text-[#3DDC97]" 
                          : "text-white/55 hover:text-white"
                      }`}
                      title={isPinned ? "Unpin Note" : "Pin Note to Top"}
                    >
                      <Pin className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setViewMode(viewMode === "edit" ? "preview" : "edit")}
                      className={`liquid-glass press px-3 h-8 rounded-full text-xs font-['Samsung_Sharp_Sans'] font-bold transition-all ${
                        viewMode === "preview" ? "text-[#3DDC97]" : "text-white"
                      }`}
                    >
                      {viewMode === "edit" ? "Preview" : "Edit"}
                    </button>
                  </div>
                </div>

                {/* Mobile Formatting Toolbar (Scrollable) */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                  <div className="liquid-glass flex items-center p-1 rounded-full gap-0.5 shrink-0">
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); applyFormat("bold"); }}
                      className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10"
                    >
                      <Bold className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); applyFormat("italic"); }}
                      className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10"
                    >
                      <Italic className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); applyFormat("h1"); }}
                      className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10"
                    >
                      <Heading1 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); applyFormat("h2"); }}
                      className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10"
                    >
                      <Heading2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); applyFormat("todo"); }}
                      className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10"
                    >
                      <CheckSquare className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); applyFormat("bullet"); }}
                      className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10"
                    >
                      <List className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); applyFormat("code"); }}
                      className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10"
                    >
                      <Code className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); applyFormat("quote"); }}
                      className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10"
                    >
                      <Quote className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyNote}
                    className="liquid-glass press h-8 w-8 rounded-full flex items-center justify-center shrink-0 text-white/70 hover:text-white"
                    title="Copy Note Text"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportNote("md")}
                    className="liquid-glass press h-8 w-8 rounded-full flex items-center justify-center shrink-0 text-white/70 hover:text-white"
                    title="Export as Markdown"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTargetId(activeNoteId)}
                    className="liquid-glass press h-8 w-8 rounded-full flex items-center justify-center shrink-0 text-white/70 hover:text-rose-400"
                    title="Delete Note"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Title Input */}
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Note Title..."
                  className="bg-transparent border-0 text-xl font-bold font-['Samsung_Sharp_Sans'] text-white px-0 focus-visible:ring-0 placeholder:text-white/20 h-auto py-1"
                />

                {/* Body Canvas */}
                {viewMode === "edit" ? (
                  <Textarea
                    ref={textareaRef}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Write your memo here..."
                    className="w-full bg-transparent border-0 px-0 text-sm font-['Questrial'] text-white/90 focus-visible:ring-0 resize-none min-h-[350px] leading-relaxed placeholder:text-muted-foreground/40"
                  />
                ) : (
                  <div className="min-h-[350px] space-y-1 bg-white/[0.02] rounded-[20px] p-4 border border-white/10">
                    {renderedLines.length > 0 ? renderedLines : <p className="text-xs text-muted-foreground/40 italic">Nothing to preview.</p>}
                  </div>
                )}

                {/* Mobile Bottom Status Bar */}
                <div className="pt-2.5 border-t border-white/10 flex items-center justify-between text-[11px] text-muted-foreground font-['Questrial']">
                  <span>{wordCount} words • {charCount} chars</span>
                  <span className="liquid-glass px-2.5 py-0.5 rounded-full font-mono text-[10px] text-[#3DDC97]">Auto-saved</span>
                </div>
              </div>
            ) : (
              <div className="py-16 text-center text-xs text-muted-foreground font-['Questrial']">
                <div className="liquid-glass h-12 w-12 rounded-2xl mx-auto mb-3 flex items-center justify-center">
                  <StickyNote className="h-5 w-5 text-white/40" />
                </div>
                <p>No note selected. Choose a memo from the list.</p>
                <Button onClick={() => setMobileView("list")} className="press mt-3 bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-bold text-xs rounded-full px-4 h-9">
                  View All Memos
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ======================================================== */}
      {/* 2. DESKTOP-ONLY VIEW (12-Col Responsive Grid with Collapsible Sidebar) */}
      {/* ======================================================== */}
      <div className="hidden lg:grid grid-cols-12 gap-5 min-h-[620px]">
        
        {/* LEFT NAVIGATOR */}
        {isSidebarOpen && (
          <div className="lg:col-span-4 rounded-[26px] border border-white/10 bg-[#0c100e] p-4 shadow-2xl flex flex-col justify-between overflow-hidden transition-all duration-300">
            <div className="space-y-3 flex-1 flex flex-col overflow-hidden">
              
              {/* Search + Collapse */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <Input 
                    placeholder="Search notes & memos..." 
                    value={searchQuery} 
                    onChange={(e) => setSearchQuery(e.target.value)} 
                    className="bg-white/[0.04] border-white/10 rounded-full pl-9 h-9 text-xs text-white placeholder:text-muted-foreground/60 w-full focus-visible:ring-[#3DDC97]/40"
                  />
                </div>
                
                <button
                  type="button"
                  onClick={() => setIsSidebarOpen(false)}
                  className="liquid-glass press h-9 w-9 rounded-full flex items-center justify-center text-white/70 hover:text-white transition-colors cursor-pointer shrink-0"
                  title="Collapse Notes List (Expand Canvas)"
                >
                  <PanelLeftClose className="h-4 w-4" />
                </button>
              </div>

              {/* Category Filter Pills */}
              <LiquidGlassSegmented
                layoutId="notesDesktopCatPill"
                value={selectedTagFilter}
                onChange={setSelectedTagFilter}
                scrollable
                className="w-full"
                buttonClassName="px-3 py-1 text-[11px] font-['Samsung_Sharp_Sans'] font-bold"
                options={[
                  { id: "all", label: "All" },
                  { id: "pinned", label: "Pinned" },
                  { id: "strategy", label: "Strategy" },
                  { id: "finance", label: "Finance" },
                  { id: "meeting", label: "Meeting" },
                  { id: "todo", label: "To-Do" },
                ]}
              />

              {/* Cards List */}
              <div className="space-y-2.5 overflow-y-auto max-h-[520px] custom-scrollbar pr-1 flex-1">
                {filteredNotes.length === 0 ? (
                  <div className="py-16 text-center text-xs text-muted-foreground font-['Questrial']">
                    <div className="liquid-glass h-12 w-12 rounded-2xl mx-auto mb-3 flex items-center justify-center">
                      <StickyNote className="h-5 w-5 text-white/40" />
                    </div>
                    <p>No notes matching your search.</p>
                  </div>
                ) : (
                  filteredNotes.map((n) => {
                    const isActive = n.id === activeNoteId;
                    const catObj = CATEGORIES.find(c => c.id === n.category) || CATEGORIES[0];

                    return (
                      <div
                        key={n.id}
                        onClick={() => selectNote(n)}
                        className={`group p-3.5 rounded-[22px] cursor-pointer transition-all border relative flex flex-col justify-between font-sans ${
                          isActive
                            ? "bg-white/[0.06] border-white/25 text-white shadow-xl"
                            : "bg-white/[0.025] border-white/10 hover:bg-white/[0.04] hover:border-white/20 text-muted-foreground hover:text-white"
                        }`}
                      >
                        <div className="w-full">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              {n.is_pinned && (
                                <Pin className="h-3 w-3 text-[#3DDC97] shrink-0" />
                              )}
                              <span className={`liquid-glass px-2.5 py-0.5 rounded-full text-[10px] font-mono tracking-wider uppercase ${catObj.color} font-semibold`}>
                                {catObj.label}
                              </span>
                            </div>

                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  togglePin(n.id, !!n.is_pinned);
                                }}
                                className={`liquid-glass press h-6.5 w-6.5 rounded-full flex items-center justify-center transition-colors ${n.is_pinned ? "text-[#3DDC97]" : "text-white/65 hover:text-white"}`}
                                title={n.is_pinned ? "Unpin Note" : "Pin Note"}
                              >
                                <Pin className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeleteTargetId(n.id);
                                }}
                                className="liquid-glass press h-6.5 w-6.5 rounded-full flex items-center justify-center text-white/65 hover:text-rose-400 transition-colors"
                                title="Delete Note"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>

                          <h4 className="text-sm font-bold font-['Samsung_Sharp_Sans'] text-white truncate mt-1.5">
                            {n.title || "Untitled Memo"}
                          </h4>

                          <p className="text-xs text-muted-foreground/75 line-clamp-2 mt-1 font-['Questrial'] leading-relaxed">
                            {n.content ? n.content.replace(/[#*`_\[\]]/g, "") : "Empty note..."}
                          </p>

                          <div className="mt-2.5 pt-2 border-t border-white/[0.06] flex items-center justify-between text-[10px] text-muted-foreground/55 font-['Questrial']">
                            <span>{formatDate(n.updated_at)}</span>
                            <span className="font-mono">{n.content ? `${n.content.trim().split(/\s+/).length} words` : "0 words"}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs text-muted-foreground font-['Questrial'] px-1">
              <span>{notes.length} Total Notes</span>
              <span>{notes.filter(n => n.is_pinned).length} Pinned</span>
            </div>
          </div>
        )}

        {/* RIGHT EDITOR */}
        <div className={`${isSidebarOpen ? "lg:col-span-8" : "lg:col-span-12"} rounded-[26px] border border-white/10 bg-[#0c100e] p-6 sm:p-7 shadow-2xl flex flex-col justify-between overflow-hidden relative transition-all duration-300`}>
          {activeNoteId ? (
            <div className="flex-1 flex flex-col space-y-4">
              
              {/* Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  {!isSidebarOpen && (
                    <button
                      type="button"
                      onClick={() => setIsSidebarOpen(true)}
                      className="liquid-glass press flex items-center gap-1.5 px-3.5 h-8 rounded-full text-white text-xs font-['Samsung_Sharp_Sans'] font-semibold transition-colors cursor-pointer"
                      title="Show Notes Sidebar"
                    >
                      <PanelLeftOpen className="h-3.5 w-3.5 text-[#3DDC97]" />
                      <span>Notes</span>
                    </button>
                  )}

                  {isSidebarOpen && (
                    <button
                      type="button"
                      onClick={() => setIsSidebarOpen(false)}
                      className="liquid-glass press h-8 w-8 rounded-full flex items-center justify-center text-white/70 hover:text-white transition-colors cursor-pointer"
                      title="Expand to Full Width (Hide Sidebar)"
                    >
                      <PanelLeftClose className="h-4 w-4" />
                    </button>
                  )}

                  <Select value={category} onValueChange={(v: NoteCategory) => setCategory(v)}>
                    <SelectTrigger className="liquid-glass border-0 rounded-full text-xs h-8 text-white w-32 font-['Samsung_Sharp_Sans'] font-medium px-3">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="liquid-glass-dropdown border-white/10 text-white text-xs !rounded-[22px] p-1">
                      {CATEGORIES.map((cat) => (
                        <SelectItem key={cat.id} value={cat.id} className="rounded-xl">
                          <span className={cat.color}>{cat.label}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <button
                    type="button"
                    onClick={() => setIsPinned(!isPinned)}
                    className={`liquid-glass press h-8 w-8 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                      isPinned 
                        ? "text-[#3DDC97]" 
                        : "text-white/55 hover:text-white"
                    }`}
                    title={isPinned ? "Unpin Note" : "Pin Note to Top"}
                  >
                    <Pin className="h-4 w-4" />
                  </button>

                  <LiquidGlassSegmented
                    layoutId="notesEditorModePill"
                    value={viewMode}
                    onChange={setViewMode}
                    className="p-0.5"
                    buttonClassName="px-3 py-1 text-[11px] font-['Samsung_Sharp_Sans'] font-bold"
                    options={[
                      { id: "edit", label: "Edit" },
                      { id: "preview", label: "Preview", icon: <Eye className="h-3 w-3" /> },
                    ]}
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="liquid-glass flex items-center p-1 rounded-full gap-0.5">
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); applyFormat("bold"); }}
                      className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      title="Bold (**text**)"
                    >
                      <Bold className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); applyFormat("italic"); }}
                      className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      title="Italic (*text*)"
                    >
                      <Italic className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); applyFormat("h1"); }}
                      className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      title="Heading 1 (# Heading)"
                    >
                      <Heading1 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); applyFormat("h2"); }}
                      className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      title="Heading 2 (## Heading)"
                    >
                      <Heading2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); applyFormat("todo"); }}
                      className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      title="Interactive Checklist (- [ ] Task)"
                    >
                      <CheckSquare className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); applyFormat("bullet"); }}
                      className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      title="Bullet Point (• Item)"
                    >
                      <List className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); applyFormat("code"); }}
                      className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      title="Code Block (```)"
                    >
                      <Code className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); applyFormat("quote"); }}
                      className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      title="Quote Block (> Quote)"
                    >
                      <Quote className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyNote}
                    className="liquid-glass press h-8 w-8 rounded-full flex items-center justify-center text-white/70 hover:text-white transition-colors ml-0.5 cursor-pointer"
                    title="Copy Note Text"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportNote("md")}
                    className="liquid-glass press h-8 w-8 rounded-full flex items-center justify-center text-white/70 hover:text-white transition-colors cursor-pointer"
                    title="Export as Markdown (.md)"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTargetId(activeNoteId)}
                    className="liquid-glass press h-8 w-8 rounded-full flex items-center justify-center text-white/70 hover:text-rose-400 transition-colors cursor-pointer"
                    title="Delete Note"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Title Input */}
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Note Title..."
                className="bg-transparent border-0 text-2xl font-bold font-['Samsung_Sharp_Sans'] text-white px-0 focus-visible:ring-0 placeholder:text-white/20 h-auto py-1 tracking-tight"
              />

              {/* Canvas */}
              <div className="flex-1 flex flex-col">
                {viewMode === "edit" ? (
                  <Textarea
                    ref={textareaRef}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Write your meeting memo, financial strategy, or executive scratchpad here... (Supports Markdown like **bold**, # Heading, and - [ ] Todo)"
                    className="flex-1 bg-transparent border-0 px-0 text-sm font-['Questrial'] text-white/90 focus-visible:ring-0 resize-none min-h-[420px] custom-scrollbar leading-relaxed placeholder:text-muted-foreground/40"
                  />
                ) : (
                  <div className="flex-1 min-h-[420px] overflow-y-auto custom-scrollbar pr-2 py-2 space-y-1 bg-white/[0.02] rounded-[20px] p-4 border border-white/10">
                    {renderedLines.length > 0 ? (
                      renderedLines
                    ) : (
                      <p className="text-xs text-muted-foreground/40 italic">Nothing to preview yet. Switch to Edit mode to write.</p>
                    )}
                  </div>
                )}
              </div>

              {/* Bottom Canvas Meta Status Bar */}
              <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs text-muted-foreground font-['Questrial']">
                <div className="flex items-center gap-3">
                  <span>{wordCount} words</span>
                  <span>•</span>
                  <span>{charCount} characters</span>
                  <span>•</span>
                  <span>{readingTime} min read</span>
                </div>
                
                <div className="flex items-center gap-2">
                  <span className="liquid-glass px-3 py-1 rounded-full text-[11px] font-mono text-[#3DDC97]">Markdown & Checklists Active</span>
                </div>
              </div>

            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground py-24 font-sans text-center">
              <div className="liquid-glass h-14 w-14 rounded-2xl mx-auto mb-4 flex items-center justify-center">
                <StickyNote className="h-6 w-6 text-white/45" />
              </div>
              <h3 className="text-base font-bold text-white font-['Samsung_Sharp_Sans']">No note selected</h3>
              <p className="text-xs text-muted-foreground mt-1 max-w-xs font-['Questrial']">
                Choose a note from the left list or create a new one to begin writing.
              </p>
              <Button 
                onClick={createNewNote} 
                className="press mt-4 gap-2 bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-['Samsung_Sharp_Sans'] font-bold text-xs rounded-full px-5 h-9 cursor-pointer"
              >
                <Plus className="h-4 w-4" /> Create First Note
              </Button>
            </div>
          )}
        </div>

      </div>

      {/* Delete Confirmation Alert Dialog */}
      <AlertDialog open={!!deleteTargetId} onOpenChange={(open) => !open && setDeleteTargetId(null)}>
        <AlertDialogContent className="liquid-glass-dropdown border-white/10 text-white sm:max-w-md font-sans !rounded-[26px]">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-['Samsung_Sharp_Sans'] text-lg flex items-center gap-2.5 text-white">
              <span className="liquid-glass h-8 w-8 rounded-xl inline-flex items-center justify-center shrink-0">
                <Trash2 className="h-4 w-4 text-rose-400" />
              </span>
              Delete Note?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-white/65 font-['Questrial'] mt-1.5 leading-relaxed">
              Are you sure you want to delete this note from your workspace? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 gap-2 sm:gap-2">
            <AlertDialogCancel onClick={() => setDeleteTargetId(null)} className="liquid-glass press border-0 bg-transparent hover:bg-transparent text-white text-xs rounded-full px-4 h-9">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteTargetId && confirmDeleteNote(deleteTargetId)} className="press bg-rose-500 hover:bg-rose-600 text-white font-['Samsung_Sharp_Sans'] font-bold text-xs rounded-full px-5 h-9">
              Delete Note
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export const Route = createFileRoute("/_authenticated/app/p/$plannerId/notes")({
  component: NotesPage,
});
