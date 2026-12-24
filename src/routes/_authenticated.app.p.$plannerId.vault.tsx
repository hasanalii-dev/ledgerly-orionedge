import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Folder, Upload, FileText, Download, Trash2, Link, Plus, ShieldCheck, ExternalLink, Loader2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { useRef, useState, useEffect } from "react";

export const Route = createFileRoute("/_authenticated/app/p/$plannerId/vault")({
  component: VaultPage,
});

type F = { id: string; name: string };
type Doc = { id: string; folder_id: string | null; file_name: string; file_path: string; size_bytes: number | null; mime_type: string | null; created_at: string };

function VaultPage() {
  const { plannerId } = Route.useParams();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [activeFolder, setActiveFolder] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkName, setLinkName] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [savingLink, setSavingLink] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [docToDelete, setDocToDelete] = useState<Doc | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
      setUserId(data.user?.id ?? null);
    });
  }, []);

  const { data: folders = [], isLoading: isFoldersLoading } = useQuery({
    queryKey: ["folders", plannerId],
    queryFn: async () => ((await supabase.from("doc_folders").select("id, name").eq("planner_id", plannerId).order("name")).data ?? []) as F[],
  });
  const { data: docs = [], isLoading: isDocsLoading } = useQuery({
    queryKey: ["docs", plannerId, activeFolder],
    queryFn: async () => {
      let q = supabase.from("documents").select("*").eq("planner_id", plannerId).order("created_at", { ascending: false });
      if (activeFolder) q = q.eq("folder_id", activeFolder);
      return ((await q).data ?? []) as unknown as Doc[];
    },
  });

  async function upload(files: FileList | null) {
    if (!files || files.length === 0) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const path = `${user.id}/${plannerId}/${Date.now()}-${file.name}`;
        const { error: upErr } = await supabase.storage.from("planner-files").upload(path, file);
        if (upErr) { toast.error(upErr.message); continue; }
        const { error } = await supabase.from("documents").insert({
          planner_id: plannerId, user_id: user.id, folder_id: activeFolder,
          file_name: file.name, file_path: path, size_bytes: file.size, mime_type: file.type,
        });
        if (error) toast.error(error.message);
      }
      toast.success("Uploaded");
      qc.invalidateQueries({ queryKey: ["docs", plannerId] });
    } finally {
      setUploading(false);
    }
  }

  async function saveLink() {
    if (!userId) return;
    const cleanName = linkName.trim();
    const cleanUrl = linkUrl.trim();
    if (!cleanName || !cleanUrl) {
      toast.error("Please provide both a name and a URL");
      return;
    }

    setSavingLink(true);
    const { error } = await supabase.from("documents").insert({
      planner_id: plannerId, user_id: userId, folder_id: activeFolder,
      file_name: cleanName, file_path: cleanUrl, size_bytes: null, mime_type: "link",
    });
    setSavingLink(false);

    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Link added");
      setLinkDialogOpen(false);
      setLinkName("");
      setLinkUrl("");
      qc.invalidateQueries({ queryKey: ["docs", plannerId] });
    }
  }

  async function download(doc: Doc) {
    if (doc.mime_type === "link") {
      window.open(doc.file_path, "_blank");
      return;
    }
    const { data, error } = await supabase.storage.from("planner-files").createSignedUrl(doc.file_path, 60);
    if (error) return toast.error(error.message);
    window.open(data.signedUrl, "_blank");
  }

  async function confirmRemove(doc: Doc) {
    if (doc.mime_type !== "link") {
      await supabase.storage.from("planner-files").remove([doc.file_path]);
    }
    const { error } = await supabase.from("documents").delete().eq("id", doc.id);
    if (error) toast.error(error.message);
    else toast.success("Removed from vault");
    setDocToDelete(null);
    qc.invalidateQueries({ queryKey: ["docs", plannerId] });
  }

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl flex items-center gap-2.5">
            <span className="liquid-glass h-9 w-9 rounded-2xl inline-flex items-center justify-center shrink-0">
              <ShieldCheck className="h-4.5 w-4.5 text-[#3DDC97]" />
            </span>
            Vault
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Invoices, receipts, contracts — private and encrypted at rest.</p>
        </div>
        <input ref={fileRef} type="file" multiple hidden onChange={(e) => upload(e.target.files)} />
        {userEmail === "hasanalijaffe@gmail.com" ? (
          <Button disabled={uploading} onClick={() => fileRef.current?.click()} className="press bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-['Samsung_Sharp_Sans'] font-bold text-xs gap-2 rounded-full px-4 h-9 self-start sm:self-auto">
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {uploading ? "Uploading..." : "Upload"}
          </Button>
        ) : (
          <Button onClick={() => setLinkDialogOpen(true)} className="press bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-['Samsung_Sharp_Sans'] font-bold text-xs gap-2 rounded-full px-4 h-9 self-start sm:self-auto">
            <Plus className="h-4 w-4" />Add Link
          </Button>
        )}
      </div>

      <div className="flex flex-col md:grid md:grid-cols-[248px_1fr] gap-5">
        <div className="rounded-[24px] border border-white/10 bg-[#0c100e] p-2.5 h-fit space-y-1 shadow-xl">
          <button
            type="button"
            onClick={() => setActiveFolder(null)}
            className={`w-full text-left px-3 py-2 rounded-full text-xs font-medium flex items-center justify-between gap-2 transition-all press ${
              !activeFolder ? "liquid-glass text-[#3DDC97] font-semibold" : "text-white/70 hover:text-white hover:bg-white/[0.04]"
            }`}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Folder className="h-3.5 w-3.5 shrink-0" />
              All files
            </span>
            {!activeFolder && (
              <span className="text-[10px] text-white/60 px-2 py-0.5 rounded-full bg-white/[0.06]">
                {docs.length}
              </span>
            )}
          </button>
          {isFoldersLoading ? (
            <div className="space-y-1.5 pt-1">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-full rounded-full" />
              ))}
            </div>
          ) : folders.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setActiveFolder(f.id)}
              className={`w-full text-left px-3 py-2 rounded-full text-xs font-medium flex items-center justify-between gap-2 transition-all press ${
                activeFolder === f.id ? "liquid-glass text-[#3DDC97] font-semibold" : "text-white/70 hover:text-white hover:bg-white/[0.04]"
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Folder className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{f.name}</span>
              </span>
              {activeFolder === f.id && (
                <span className="text-[10px] text-white/60 px-2 py-0.5 rounded-full bg-white/[0.06]">
                  {docs.length}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="rounded-[26px] border border-white/10 bg-[#0c100e] overflow-hidden shadow-xl">
          {isDocsLoading ? (
            <div className="divide-y divide-white/[0.07]">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="flex items-center gap-3.5 px-4 sm:px-5 py-3.5">
                  <Skeleton className="h-9 w-9 rounded-xl shrink-0" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-44 rounded-md" />
                    <Skeleton className="h-3 w-28 rounded-md" />
                  </div>
                  <Skeleton className="h-8 w-8 rounded-full shrink-0" />
                </div>
              ))}
            </div>
          ) : docs.length === 0 ? (
            <div className="p-14 sm:p-16 text-center text-sm text-muted-foreground">
              {userEmail === "hasanalijaffe@gmail.com" ? (
                <>
                  <div className="liquid-glass h-14 w-14 rounded-2xl mx-auto mb-4 flex items-center justify-center">
                    <Upload className="h-6 w-6 text-white/45" />
                  </div>
                  <p className="text-white/80 font-medium">No documents here yet</p>
                  <p className="text-xs text-white/50 mt-1">Click Upload to add a file to your documents.</p>
                  <p className="text-[11px] text-white/40 mt-2 max-w-xs mx-auto">Direct file uploading via drag and drop is a Premium feature. Upgrade your subscription to unlock.</p>
                </>
              ) : (
                <>
                  <div className="liquid-glass h-14 w-14 rounded-2xl mx-auto mb-4 flex items-center justify-center">
                    <Link className="h-6 w-6 text-white/45" />
                  </div>
                  <p className="text-white/80 font-medium">No links saved yet</p>
                  <p className="text-xs text-white/50 mt-1">Click Add Link to attach a URL to your vault.</p>
                </>
              )}
            </div>
          ) : (
            <div className="divide-y divide-white/[0.07]">
              {docs.map((d) => (
                <div key={d.id} className="flex items-center gap-3.5 px-4 sm:px-5 py-3.5 hover:bg-white/[0.03] transition-colors group">
                  <div className="liquid-glass h-9 w-9 rounded-xl flex items-center justify-center shrink-0">
                    {d.mime_type === "link" ? (
                      <Link className="h-4 w-4 text-sky-400" />
                    ) : (
                      <FileText className="h-4 w-4 text-[#3DDC97]" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-white truncate">{d.file_name}</span>
                      <span className="liquid-glass text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full text-white/70 shrink-0">
                        {d.mime_type === "link" ? "Link" : "File"}
                      </span>
                    </div>
                    <div className="text-xs text-white/50 mt-0.5">
                      {d.mime_type === "link" ? "External Link" : (d.size_bytes ? `${(d.size_bytes / 1024).toFixed(1)} KB` : "File")} · {new Date(d.created_at).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => download(d)}
                      title={d.mime_type === "link" ? "Open link" : "Download file"}
                      className="liquid-glass press h-8 w-8 rounded-full flex items-center justify-center text-white/75 hover:text-white transition-all sm:opacity-75 sm:group-hover:opacity-100"
                    >
                      {d.mime_type === "link" ? <ExternalLink className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDocToDelete(d)}
                      title="Delete item"
                      className="liquid-glass press h-8 w-8 rounded-full flex items-center justify-center text-white/65 hover:text-red-400 transition-all sm:opacity-75 sm:group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add External Link Dialog */}
      <Dialog open={linkDialogOpen} onOpenChange={setLinkDialogOpen}>
        <DialogContent className="sm:max-w-md liquid-glass-dropdown text-white !rounded-[26px] border-white/10 font-sans">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2.5 font-display text-xl">
              <span className="liquid-glass h-8 w-8 rounded-xl inline-flex items-center justify-center shrink-0">
                <Link className="h-4 w-4 text-[#3DDC97]" />
              </span>
              Add Vault Link
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-xs text-white/70 font-medium px-1">Document Name</label>
              <Input
                placeholder="e.g. Client Service Agreement"
                value={linkName}
                onChange={(e) => setLinkName(e.target.value)}
                className="rounded-full bg-white/[0.05] border-white/10 h-10 px-4 text-sm focus-visible:ring-[#3DDC97]/40"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-white/70 font-medium px-1">URL (Google Drive, Dropbox, etc.)</label>
              <Input
                placeholder="https://..."
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                className="rounded-full bg-white/[0.05] border-white/10 h-10 px-4 text-sm focus-visible:ring-[#3DDC97]/40"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="ghost" onClick={() => setLinkDialogOpen(false)} className="liquid-glass press rounded-full px-4 h-9 text-xs text-white/80 hover:text-white">
              Cancel
            </Button>
            <Button onClick={saveLink} disabled={savingLink} className="press bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-['Samsung_Sharp_Sans'] font-bold rounded-full px-5 h-9 text-xs gap-1.5">
              {savingLink && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {savingLink ? "Saving..." : "Save Link"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!docToDelete} onOpenChange={(open) => { if (!open) setDocToDelete(null); }}>
        <AlertDialogContent className="liquid-glass-dropdown text-white !rounded-[26px] border-white/10 font-sans">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2.5 text-lg">
              <span className="liquid-glass h-8 w-8 rounded-xl inline-flex items-center justify-center shrink-0">
                <Trash2 className="h-4 w-4 text-red-400" />
              </span>
              Remove from Vault?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-white/65 text-xs">
              This will permanently remove <span className="text-white font-medium">"{docToDelete?.file_name}"</span> from your planner vault.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-2">
            <AlertDialogCancel className="liquid-glass press rounded-full px-4 h-9 text-xs text-white border-0 bg-transparent hover:bg-transparent">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { if (docToDelete) confirmRemove(docToDelete); }}
              className="press bg-red-500/90 hover:bg-red-500 text-white font-semibold rounded-full px-5 h-9 text-xs"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
