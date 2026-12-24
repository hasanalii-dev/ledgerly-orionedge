import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Copy,
  Scissors,
  ClipboardPaste,
  CheckSquare,
  RefreshCw,
  Calculator,
  Bell,
  Link2,
} from "lucide-react";
import { toast } from "sonner";
import { sounds } from "@/lib/sounds";

type EditableElement = HTMLInputElement | HTMLTextAreaElement;

function isTextInput(el: Element | null): el is EditableElement {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled;
  if (el instanceof HTMLInputElement) {
    const type = (el.type || "text").toLowerCase();
    return (
      ["text", "search", "email", "url", "tel", "password", "number"].includes(type) &&
      !el.readOnly &&
      !el.disabled
    );
  }
  return false;
}

type ContextMenuState = {
  x: number;
  y: number;
  selectedText: string;
  editableEl: EditableElement | null;
  hasInputSelection: boolean;
};

export function CustomContextMenu() {
  const [menu, setMenu] = useState<ContextMenuState | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const plannerMatch = pathname.match(/\/app\/p\/([^/]+)/);
  const plannerId = plannerMatch?.[1];

  useEffect(() => {
    const handleContextMenu = (e: MouseEvent) => {
      // Allow Shift+Right-Click for native browser/DevTools inspection
      if (e.shiftKey) return;

      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-planner-context-item]")) {
        // Sidebar planner items manage their own dedicated context menu
        setMenu(null);
        return;
      }

      e.preventDefault();

      const editableEl = isTextInput(target)
        ? target
        : isTextInput(document.activeElement)
          ? (document.activeElement as EditableElement)
          : null;

      const selectedText = window.getSelection()?.toString() ?? "";
      const hasInputSelection =
        !!editableEl &&
        editableEl.selectionStart !== null &&
        editableEl.selectionEnd !== null &&
        editableEl.selectionEnd > editableEl.selectionStart;

      const menuW = 224;
      const menuH = 290;
      const x = Math.min(e.clientX, window.innerWidth - menuW - 12);
      const y = Math.min(e.clientY, window.innerHeight - menuH - 12);

      sounds.click();
      setMenu({
        x: Math.max(12, x),
        y: Math.max(12, y),
        selectedText,
        editableEl,
        hasInputSelection,
      });
    };

    const close = () => setMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(null);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenu(null);
      }
    };

    window.addEventListener("contextmenu", handleContextMenu);
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("contextmenu", handleContextMenu);
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  if (typeof document === "undefined") return null;

  const canCopy = Boolean(menu && (menu.selectedText || menu.hasInputSelection));
  const canCut = Boolean(menu && menu.editableEl && menu.hasInputSelection);
  const canPaste = Boolean(menu && menu.editableEl);

  const handleCopy = async () => {
    if (!menu) return;
    const text =
      menu.hasInputSelection && menu.editableEl
        ? menu.editableEl.value.slice(menu.editableEl.selectionStart ?? 0, menu.editableEl.selectionEnd ?? 0)
        : menu.selectedText;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Clipboard permission denied");
    }
    setMenu(null);
  };

  const handleCut = async () => {
    if (!menu) return;
    const el = menu.editableEl;
    if (!el || el.selectionStart === null || el.selectionEnd === null) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const text = el.value.slice(start, end);
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      const nextVal = el.value.slice(0, start) + el.value.slice(end);
      const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")?.set;
      setter?.call(el, nextVal);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.focus();
      el.setSelectionRange(start, start);
      sounds.click();
    } catch {
      toast.error("Clipboard permission denied");
    }
    setMenu(null);
  };

  const handlePaste = async () => {
    if (!menu) return;
    const el = menu.editableEl;
    if (!el) return;
    try {
      const clipText = await navigator.clipboard.readText();
      const start = el.selectionStart ?? el.value.length;
      const end = el.selectionEnd ?? el.value.length;
      const nextVal = el.value.slice(0, start) + clipText + el.value.slice(end);
      const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")?.set;
      setter?.call(el, nextVal);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.focus();
      const cursor = start + clipText.length;
      el.setSelectionRange(cursor, cursor);
      sounds.click();
    } catch {
      toast.error("Allow clipboard access to paste");
    }
    setMenu(null);
  };

  const handleSelectAll = () => {
    if (!menu) return;
    if (menu.editableEl) {
      menu.editableEl.focus();
      menu.editableEl.select();
    } else {
      const range = document.createRange();
      range.selectNodeContents(document.body);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
    sounds.click();
    setMenu(null);
  };

  const itemClass =
    "w-full flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-xs text-white/85 hover:bg-white/[0.12] hover:text-white transition-colors text-left cursor-pointer disabled:opacity-35 disabled:pointer-events-none";

  return createPortal(
    <AnimatePresence>
      {menu && (
        <motion.div
          key={`${menu.x}-${menu.y}`}
          ref={menuRef}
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
            left: menu.x,
            top: menu.y,
            zIndex: 9999,
            transformOrigin: "top left",
          }}
          className="liquid-glass-dropdown w-56 rounded-2xl p-1.5 text-white shadow-2xl"
        >
      {/* Standard Clipboard Actions */}
      <button type="button" disabled={!canCut} onClick={handleCut} className={itemClass}>
        <Scissors className="h-3.5 w-3.5 text-white/70" />
        <span>Cut</span>
      </button>
      <button type="button" disabled={!canCopy} onClick={handleCopy} className={itemClass}>
        <Copy className="h-3.5 w-3.5 text-white/70" />
        <span>Copy</span>
      </button>
      <button type="button" disabled={!canPaste} onClick={handlePaste} className={itemClass}>
        <ClipboardPaste className="h-3.5 w-3.5 text-white/70" />
        <span>Paste</span>
      </button>
      <button type="button" onClick={handleSelectAll} className={itemClass}>
        <CheckSquare className="h-3.5 w-3.5 text-white/70" />
        <span>Select All</span>
      </button>

      <div className="my-1 h-[1px] bg-white/10" />

      {/* Capient Special Quick Actions */}
      {plannerId && (
        <>
          <button
            type="button"
            onClick={() => {
              sounds.click();
              navigate({ to: "/app/p/$plannerId/calculator", params: { plannerId } });
              setMenu(null);
            }}
            className={itemClass}
          >
            <Calculator className="h-3.5 w-3.5 text-[#3DDC97]" />
            <span>Open Calculator</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sounds.click();
              navigate({ to: "/app/p/$plannerId/notifications", params: { plannerId } });
              setMenu(null);
            }}
            className={itemClass}
          >
            <Bell className="h-3.5 w-3.5 text-amber-400" />
            <span>Notifications</span>
          </button>
        </>
      )}

      <button
        type="button"
        onClick={async () => {
          await qc.invalidateQueries();
          toast.info("Workspace data synced");
          setMenu(null);
        }}
        className={itemClass}
      >
        <RefreshCw className="h-3.5 w-3.5 text-sky-400" />
        <span>Sync Workspace Data</span>
      </button>

      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(window.location.href);
            toast.success("Page link copied");
          } catch {
            toast.error("Could not copy link");
          }
          setMenu(null);
        }}
        className={itemClass}
      >
        <Link2 className="h-3.5 w-3.5 text-white/70" />
        <span>Copy Page Link</span>
      </button>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
