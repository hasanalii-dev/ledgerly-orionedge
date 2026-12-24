import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface LumenNavAction {
  label: string;
  subtitle?: string;
  href: string;
  iconKey: string;
}

export interface LumenStatChip {
  label: string;
  value: string;
  tone?: "emerald" | "rose" | "sky" | "neutral";
}

export interface LumenMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: number;
  feedback?: "like" | "dislike" | null;
  stats?: LumenStatChip[];
  actions?: LumenNavAction[];
  highlights?: { title: string; meta: string; amount?: string }[];
}

export interface LumenChatSession {
  id: string;
  plannerId: string | null;
  title: string;
  messages: LumenMessage[];
  updatedAt: number;
}

type Listener = () => void;

const INITIAL_MESSAGE: LumenMessage = {
  id: "lumen-welcome",
  role: "assistant",
  timestamp: Date.now(),
  text: "Hi, I'm **Lumen** — your Capient workspace assistant. Ask me to summarize your finances, search transactions, invoices, or notes, jump to any tab, or run quick math.",
  actions: [],
};

const STORAGE_KEY = "capient_lumen_sessions_v1";

function loadLocalSessions(): LumenChatSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalSessions(list: LumenChatSession[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 40)));
  } catch {
    // ignore storage quota errors
  }
}

function createBlankSession(plannerId: string | null): LumenChatSession {
  return {
    id: crypto.randomUUID(),
    plannerId,
    title: "New Chat",
    messages: [{ ...INITIAL_MESSAGE, timestamp: Date.now() }],
    updatedAt: Date.now(),
  };
}

let isOpen = false;
let sessions: LumenChatSession[] = loadLocalSessions();
if (sessions.length === 0) {
  sessions = [createBlankSession(null)];
}
let activeChatId: string = sessions[0].id;
let remoteSyncedForUser: string | null = null;

const openListeners = new Set<Listener>();
const stateListeners = new Set<Listener>();

function emitOpen() {
  openListeners.forEach((l) => l());
}

function emitState() {
  saveLocalSessions(sessions);
  stateListeners.forEach((l) => l());
}

export function openLumen() {
  if (!isOpen) {
    isOpen = true;
    emitOpen();
  }
}

export function closeLumen() {
  if (isOpen) {
    isOpen = false;
    emitOpen();
  }
}

export function toggleLumen() {
  isOpen = !isOpen;
  emitOpen();
}

export function useLumenOpen() {
  return useSyncExternalStore(
    (cb) => {
      openListeners.add(cb);
      return () => openListeners.delete(cb);
    },
    () => isOpen,
    () => false
  );
}

async function persistSessionToSupabase(session: LumenChatSession) {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    await (supabase as any).from("lumen_chats").upsert(
      {
        id: session.id,
        user_id: user.id,
        planner_id: session.plannerId,
        title: session.title,
        messages: session.messages,
        updated_at: new Date(session.updatedAt).toISOString(),
      },
      { onConflict: "id" }
    );
  } catch {
    // Table may not be migrated yet; localStorage keeps history working
  }
}

export async function syncLumenChatsFromSupabase(plannerId: string | null) {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const syncKey = `${user.id}:${plannerId || "global"}`;
    if (remoteSyncedForUser === syncKey) return;
    remoteSyncedForUser = syncKey;

    let query = (supabase as any)
      .from("lumen_chats")
      .select("id, planner_id, title, messages, updated_at")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(30);

    if (plannerId) {
      query = query.eq("planner_id", plannerId);
    }

    const { data, error } = await query;
    if (error || !Array.isArray(data) || data.length === 0) return;

    const remote: LumenChatSession[] = data.map((row: any) => ({
      id: row.id,
      plannerId: row.planner_id ?? null,
      title: row.title || "Untitled Chat",
      messages:
        Array.isArray(row.messages) && row.messages.length > 0
          ? row.messages
          : [{ ...INITIAL_MESSAGE }],
      updatedAt: row.updated_at ? new Date(row.updated_at).getTime() : Date.now(),
    }));

    const remoteIds = new Set(remote.map((r) => r.id));
    const localOnly = sessions.filter(
      (s) => !remoteIds.has(s.id) && s.messages.some((m) => m.role === "user")
    );
    sessions = [...remote, ...localOnly].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!sessions.some((s) => s.id === activeChatId)) {
      activeChatId = sessions[0].id;
    }
    emitState();
  } catch {
    // Ignore if table not created yet
  }
}

export function getActiveLumenSession(): LumenChatSession {
  return sessions.find((s) => s.id === activeChatId) || sessions[0];
}

export function startNewLumenChat(plannerId: string | null) {
  const next = createBlankSession(plannerId);
  sessions = [next, ...sessions];
  activeChatId = next.id;
  emitState();
}

export function selectLumenChat(chatId: string) {
  if (sessions.some((s) => s.id === chatId)) {
    activeChatId = chatId;
    emitState();
  }
}

export function renameLumenChat(chatId: string, newTitle: string) {
  const clean = newTitle.trim();
  if (!clean) return;
  sessions = sessions.map((s) =>
    s.id === chatId ? { ...s, title: clean, updatedAt: Date.now() } : s
  );
  const target = sessions.find((s) => s.id === chatId);
  emitState();
  if (target) void persistSessionToSupabase(target);
}

export async function deleteLumenChat(chatId: string, plannerId: string | null) {
  sessions = sessions.filter((s) => s.id !== chatId);
  if (sessions.length === 0) {
    sessions = [createBlankSession(plannerId)];
  }
  if (activeChatId === chatId) {
    activeChatId = sessions[0].id;
  }
  emitState();
  try {
    await (supabase as any).from("lumen_chats").delete().eq("id", chatId);
  } catch {
    // ignore if table not created yet
  }
}

export function appendLumenMessage(msg: LumenMessage, plannerId: string | null = null) {
  let updatedTarget: LumenChatSession | null = null;
  sessions = sessions.map((s) => {
    if (s.id !== activeChatId) return s;
    const nextMessages = [...s.messages, msg];
    const autoTitle =
      s.title === "New Chat" && msg.role === "user"
        ? msg.text.slice(0, 38) + (msg.text.length > 38 ? "…" : "")
        : s.title;
    updatedTarget = {
      ...s,
      plannerId: s.plannerId ?? plannerId,
      title: autoTitle,
      messages: nextMessages,
      updatedAt: Date.now(),
    };
    return updatedTarget;
  });
  emitState();
  if (updatedTarget && (updatedTarget as LumenChatSession).messages.some((m) => m.role === "user")) {
    void persistSessionToSupabase(updatedTarget);
  }
}

export function setLumenMessageFeedback(msgId: string, feedback: "like" | "dislike") {
  let updatedTarget: LumenChatSession | null = null;
  sessions = sessions.map((s) => {
    if (s.id !== activeChatId) return s;
    updatedTarget = {
      ...s,
      messages: s.messages.map((m) =>
        m.id === msgId
          ? { ...m, feedback: m.feedback === feedback ? null : feedback }
          : m
      ),
    };
    return updatedTarget;
  });
  emitState();
  if (updatedTarget && (updatedTarget as LumenChatSession).messages.some((m) => m.role === "user")) {
    void persistSessionToSupabase(updatedTarget);
  }
}

export function resetLumenMessages(plannerId: string | null = null) {
  startNewLumenChat(plannerId);
}

export function useLumenSessions() {
  return useSyncExternalStore(
    (cb) => {
      stateListeners.add(cb);
      return () => stateListeners.delete(cb);
    },
    () => sessions,
    () => sessions
  );
}

export function useLumenMessages() {
  return useSyncExternalStore(
    (cb) => {
      stateListeners.add(cb);
      return () => stateListeners.delete(cb);
    },
    () => getActiveLumenSession().messages,
    () => getActiveLumenSession().messages
  );
}

export function useActiveLumenChat() {
  return useSyncExternalStore(
    (cb) => {
      stateListeners.add(cb);
      return () => stateListeners.delete(cb);
    },
    () => getActiveLumenSession(),
    () => getActiveLumenSession()
  );
}
