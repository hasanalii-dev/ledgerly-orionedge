import { Link, useRouterState, useParams } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { LayoutDashboard, Calendar, Wallet, Menu, User, Calculator, ChevronUp, HelpCircle, X, Moon, Clock, CalendarDays, RotateCcw, Trash2, Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSidebar } from "@/components/ui/sidebar";
import { useState, useEffect, useRef, useCallback } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { haptics } from "@/lib/haptics";
import { sounds } from "@/lib/sounds";
import { useMobileDockBulkActions, useMobileDockSaveActions } from "@/lib/mobile-dock-override";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { LiquidGlassPillBean } from "@/components/ui/liquid-glass-pills";
import { LumenOrbIcon } from "@/components/lumen-chatbot";
import { useLumenOpen, toggleLumen } from "@/lib/lumen-store";

export function MobileBottomNav() {
  const { setOpenMobile, openMobile } = useSidebar();
  const lumenOpen = useLumenOpen();
  const bulkActions = useMobileDockBulkActions();
  const saveActions = useMobileDockSaveActions();
  const params = useParams({ strict: false });
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [dockHidden, setDockHidden] = useState(false);
  const [isPressing, setIsPressing] = useState(false);
  const [showHoldHint, setShowHoldHint] = useState(false);
  const [hintDismissed, setHintDismissed] = useState(true);
  const [pressProgress, setPressProgress] = useState(0);

  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const progressAnimRef = useRef<number | null>(null);
  const touchStartPos = useRef<{ x: number; y: number; time: number } | null>(null);
  const isLongPressTriggered = useRef(false);

  useEffect(() => {
    const saved = localStorage.getItem("capient_mobile_dock_hidden");
    if (saved === "true") setDockHidden(true);

    const dismissed = localStorage.getItem("capient_hide_dock_hint");
    if (dismissed !== "true") {
      setHintDismissed(false);
    }
  }, []);

  const toggleDock = useCallback((hidden: boolean) => {
    setDockHidden(hidden);
    localStorage.setItem("capient_mobile_dock_hidden", hidden ? "true" : "false");
    if (hidden) {
      haptics.heavy();
    } else {
      haptics.light();
    }
  }, []);

  // Cancel long-press timers and progress animations
  const cancelLongPress = useCallback(() => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (progressAnimRef.current) {
      cancelAnimationFrame(progressAnimRef.current);
      progressAnimRef.current = null;
    }
    setIsPressing(false);
    setShowHoldHint(false);
    setPressProgress(0);
  }, []);

  // Start long-press gesture to minimize dock
  const startLongPress = useCallback((clientX: number, clientY: number) => {
    if (dockHidden) return;
    touchStartPos.current = { x: clientX, y: clientY, time: Date.now() };
    isLongPressTriggered.current = false;
    setIsPressing(true);

    const startTime = Date.now();
    const duration = 480; // 480ms hold threshold

    // Subtle initial haptic impulse
    haptics.selection();

    // Show hold hint only after 320ms if user is actively holding and has not dismissed it
    let hintTimer: NodeJS.Timeout | null = null;
    if (!hintDismissed && localStorage.getItem("capient_hide_dock_hint") !== "true") {
      hintTimer = setTimeout(() => {
        setShowHoldHint(true);
      }, 320);
    }

    const step = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(100, (elapsed / duration) * 100);
      setPressProgress(progress);

      if (progress < 100) {
        progressAnimRef.current = requestAnimationFrame(step);
      }
    };
    progressAnimRef.current = requestAnimationFrame(step);

    longPressTimerRef.current = setTimeout(() => {
      if (hintTimer) clearTimeout(hintTimer);
      isLongPressTriggered.current = true;
      cancelLongPress();
      // Auto-dismiss hint once user successfully triggers minimization
      setHintDismissed(true);
      localStorage.setItem("capient_hide_dock_hint", "true");
      haptics.longPress();
      toggleDock(true);
    }, duration);
  }, [dockHidden, cancelLongPress, toggleDock, hintDismissed]);

  // Touch move handler: detects swipe-down or cancels long-press if scrolling
  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!touchStartPos.current || dockHidden) return;
    const touch = e.touches[0];
    const deltaX = touch.clientX - touchStartPos.current.x;
    const deltaY = touch.clientY - touchStartPos.current.y;

    // Direct downward swipe gesture on dock (> 36px) minimizes immediately
    if (deltaY > 36 && Math.abs(deltaY) > Math.abs(deltaX) * 1.3) {
      cancelLongPress();
      haptics.medium();
      toggleDock(true);
      touchStartPos.current = null;
      return;
    }

    // Cancel long press if user moves finger more than 12px
    if (Math.hypot(deltaX, deltaY) > 12) {
      cancelLongPress();
    }
  }, [dockHidden, cancelLongPress, toggleDock]);

  const handleTouchEnd = useCallback(() => {
    cancelLongPress();
    touchStartPos.current = null;
  }, [cancelLongPress]);

  let plannerId = (params as any)?.plannerId;

  // Fallback if not in URL
  const { data: profile } = useQuery({
    queryKey: ["profile_nav_fallback"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      return (await supabase.from("profiles").select("last_planner_id").eq("id", user.id).maybeSingle()).data;
    },
    enabled: !plannerId,
  });

  if (!plannerId && profile?.last_planner_id) {
    plannerId = profile.last_planner_id;
  }

  if (!plannerId) return null;

  const links = [
    { name: "Home", href: `/app/p/${plannerId}/dashboard`, icon: LayoutDashboard },
    { name: "Monthly", href: `/app/p/${plannerId}/monthly`, icon: Calendar },
    { name: "Accounts", href: `/app/p/${plannerId}/accounts`, icon: Wallet },
    { name: "Calc", href: `/app/p/${plannerId}/calculator`, icon: Calculator },
  ];

  const isProfileActive = pathname.startsWith("/app/profile");
  const isLumenTab = pathname.endsWith("/lumen") || pathname.startsWith("/app/lumen");

  if (isLumenTab) return null;

  const isBulkMode = !!bulkActions && bulkActions.count > 0;
  const isSaveMode = !!saveActions && saveActions.hasChanges && !isBulkMode;
  const isOverrideMode = isBulkMode || isSaveMode;
  const effectiveDockHidden = dockHidden && !isOverrideMode;

  return (
    <div
      className={cn(
        "fixed bottom-0 inset-x-0 flex justify-center z-30 md:hidden pb-2.5 pointer-events-none select-none transition-all duration-150",
        openMobile ? "opacity-0 invisible pointer-events-none" : "opacity-100"
      )}
    >
      <div
        className={cn(
          "pointer-events-auto relative transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]",
          isOverrideMode ? "w-auto max-w-[94vw]" : "w-[94%] max-w-[404px]",
          openMobile && "pointer-events-none",
          effectiveDockHidden ? "translate-y-[calc(100%-14px)]" : "translate-y-0",
          isPressing && !effectiveDockHidden && !isOverrideMode ? "scale-[0.975]" : "scale-100",
          effectiveDockHidden ? "cursor-pointer" : "cursor-default"
        )}
        style={{ willChange: "transform" }}
        onTouchStart={(e) => {
          if (isOverrideMode) return;
          const touch = e.touches[0];
          startLongPress(touch.clientX, touch.clientY);
        }}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        onMouseDown={(e) => { if (!isOverrideMode) startLongPress(e.clientX, e.clientY); }}
        onMouseMove={(e) => {
          if (isPressing && touchStartPos.current) {
            const delta = Math.hypot(e.clientX - touchStartPos.current.x, e.clientY - touchStartPos.current.y);
            if (delta > 12) cancelLongPress();
          }
        }}
        onMouseUp={cancelLongPress}
        onMouseLeave={cancelLongPress}
        onClick={() => {
          if (effectiveDockHidden) {
            toggleDock(false);
          }
        }}
      >
        {/* Minimized Restore Arrow Button (Restores dock when hidden) */}
        <AnimatePresence>
          {effectiveDockHidden && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.88 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 460, damping: 30 }}
              className="absolute -top-6 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center"
            >
              <button
                onClick={() => toggleDock(false)}
                className="liquid-glass-dock press group relative flex items-center justify-center h-6 w-14 rounded-full transition-all duration-200 cursor-pointer text-white/80 hover:text-white"
                aria-label="Restore Dock"
                title="Show Dock"
              >
                <ChevronUp className="w-3.5 h-3.5 transition-transform group-hover:-translate-y-0.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Hold to Minimize Tooltip with Close (X) Button and Pulsing Help Icon */}
        <AnimatePresence>
          {showHoldHint && !effectiveDockHidden && !isOverrideMode && !hintDismissed && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.92 }}
              transition={{ type: "spring", stiffness: 460, damping: 30 }}
              className="absolute -top-9 left-1/2 -translate-x-1/2 z-40"
            >
              <div className="liquid-glass-dock px-3 py-1 rounded-full text-[11px] font-medium tracking-wide text-white/90 flex items-center gap-1.5 whitespace-nowrap">
                <HelpCircle className="w-3.5 h-3.5 text-white/80 animate-pulse shrink-0" />
                <span>Hold to minimize dock</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setShowHoldHint(false);
                    setHintDismissed(true);
                    localStorage.setItem("capient_hide_dock_hint", "true");
                    haptics.light();
                  }}
                  className="ml-1 p-0.5 text-white/50 hover:text-white rounded-full transition-colors cursor-pointer"
                  title="Close and don't show again"
                  aria-label="Close and don't show again"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Hold Progress Indicator Hairline */}
        {isPressing && !effectiveDockHidden && !isOverrideMode && (
          <div className="absolute top-0 inset-x-8 h-[1.5px] rounded-full overflow-hidden z-40 pointer-events-none">
            <div
              className="h-full bg-white/70 shadow-[0_0_6px_rgba(255,255,255,0.5)] transition-all ease-linear"
              style={{ width: `${pressProgress}%` }}
            />
          </div>
        )}

        {/* Single Morphing iOS Liquid Glass Dock (Nav Tabs <-> Bulk / Save Actions) */}
        <motion.div
          layout
          transition={{ type: "spring", stiffness: 520, damping: 36, mass: 0.75 }}
          className={cn(
            "liquid-glass-dock relative flex items-center rounded-full overflow-hidden",
            isOverrideMode ? "justify-center px-2.5 py-2 gap-2" : "justify-between px-1.5 py-1.5",
          )}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {isSaveMode && saveActions ? (
              <motion.div
                key="dock-save-actions"
                initial={{ opacity: 0, scale: 0.88, y: 6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.88, y: -6 }}
                transition={{ type: "spring", stiffness: 540, damping: 34, mass: 0.7 }}
                className="flex items-center gap-2 font-['Samsung_Sharp_Sans',_sans-serif]"
              >
                <span className="text-[11px] font-medium text-white/80 pl-2 pr-1 whitespace-nowrap">
                  {saveActions.label || "Unsaved"}
                </span>

                <div className="h-4 w-px bg-white/15 shrink-0" />

                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={saveActions.saving}
                  onClick={() => { haptics.light(); saveActions.onDiscard(); }}
                  className="liquid-glass press rounded-full text-white/80 hover:text-white text-xs gap-1 h-9 px-3.5 border-0 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" /> Discard
                </Button>

                <Button
                  type="button"
                  size="sm"
                  disabled={saveActions.saving}
                  onClick={() => { haptics.medium(); saveActions.onSave(); }}
                  className="press bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black rounded-full text-xs gap-1.5 h-9 px-4 font-bold cursor-pointer"
                >
                  {saveActions.saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                  <span>{saveActions.saving ? "Saving..." : "Save Changes"}</span>
                </Button>
              </motion.div>
            ) : isBulkMode && bulkActions ? (
              <motion.div
                key="dock-bulk-actions"
                initial={{ opacity: 0, scale: 0.88, y: 6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.88, y: -6 }}
                transition={{ type: "spring", stiffness: 540, damping: 34, mass: 0.7 }}
                className="flex items-center gap-2 font-['Samsung_Sharp_Sans',_sans-serif]"
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-white pl-1 pr-0.5 shrink-0">
                  <span className="h-7 w-7 rounded-full bg-[#3DDC97] text-black flex items-center justify-center text-xs tabular-nums">
                    {bulkActions.count}
                  </span>
                </div>

                <div className="h-4 w-px bg-white/15 shrink-0" />

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => haptics.selection()}
                      className="liquid-glass press rounded-full text-white hover:text-white text-xs gap-1.5 h-9 px-3.5 border-0"
                    >
                      <Moon className="h-3.5 w-3.5 text-blue-400" /> Snooze
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    side="top"
                    sideOffset={14}
                    align="center"
                    className="liquid-glass-dropdown text-white !rounded-[24px] p-1.5"
                  >
                    <DropdownMenuItem onClick={() => bulkActions.onSnoozePreset(1)} className="text-xs gap-2 cursor-pointer">
                      <Clock className="h-3.5 w-3.5 text-blue-400" /> Snooze 1 Day (Tomorrow)
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => bulkActions.onSnoozePreset(3)} className="text-xs gap-2 cursor-pointer">
                      <Clock className="h-3.5 w-3.5 text-blue-400" /> Snooze 3 Days
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => bulkActions.onSnoozePreset(7)} className="text-xs gap-2 cursor-pointer">
                      <Clock className="h-3.5 w-3.5 text-blue-400" /> Snooze 1 Week
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => bulkActions.onOpenCustomSnooze()} className="text-xs gap-2 cursor-pointer">
                      <CalendarDays className="h-3.5 w-3.5 text-[#3DDC97]" /> Choose Custom Date...
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                {bulkActions.isSnoozedTab ? (
                  <Button
                    size="sm"
                    onClick={() => { haptics.medium(); bulkActions.onWakeUp(); }}
                    className="press bg-blue-500 hover:bg-blue-600 text-white rounded-full text-xs gap-1.5 h-9 px-3.5 font-bold"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Wake Up
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => { haptics.medium(); bulkActions.onDismiss(); }}
                    className="press bg-red-500 hover:bg-red-600 text-white rounded-full text-xs gap-1.5 h-9 px-3.5 font-bold"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Dismiss
                  </Button>
                )}

                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => { haptics.light(); bulkActions.onClear(); }}
                  className="liquid-glass press rounded-full text-white/80 hover:text-white h-9 w-9 p-0 border-0 shrink-0"
                  aria-label="Clear selection"
                >
                  <X className="h-4 w-4" />
                </Button>
              </motion.div>
            ) : (
              <motion.div
                key="dock-nav-items"
                initial={{ opacity: 0, scale: 0.9, y: -6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 6 }}
                transition={{ type: "spring", stiffness: 540, damping: 34, mass: 0.7 }}
                className="flex items-center justify-between w-full"
              >
            {/* Navigation Items (Icon + Label, with smooth rounded pill active indicator) */}
            {links.map((link) => {
              const isActive =
                pathname === link.href || (pathname.startsWith(link.href) && link.name !== "Settings");
              const Icon = link.icon;

              return (
                <Link
                  key={link.name}
                  to={link.href as any}
                  preload="intent"
                  onClick={(e) => {
                    if (dockHidden) {
                      e.preventDefault();
                      toggleDock(false);
                      return;
                    }
                    if (isLongPressTriggered.current) {
                      e.preventDefault();
                      return;
                    }
                    haptics.selection();
                  }}
                  className={cn(
                    "press relative flex flex-col items-center justify-center flex-1 h-[46px] rounded-full transition-all duration-150 group cursor-pointer select-none",
                    isActive ? "text-white" : "text-white/65 hover:text-white"
                  )}
                >
                  {/* Clean inner sliding Liquid Glass bean behind icon/label */}
                  {isActive && <LiquidGlassPillBean layoutId="activeDockNavPill" />}

                  <Icon
                    className={cn(
                      "w-[18px] h-[18px] relative z-10 transition-colors duration-150 stroke-[1.8]",
                      isActive ? "text-white" : "text-white/65 group-hover:text-white"
                    )}
                  />
                  <span
                    className={cn(
                      "text-[10px] font-['Samsung_Sharp_Sans',_sans-serif] tracking-tight relative z-10 leading-none mt-1 transition-colors duration-150",
                      isActive ? "text-white font-semibold" : "text-white/65 group-hover:text-white font-medium"
                    )}
                  >
                    {link.name}
                  </span>
                </Link>
              );
            })}

            {/* Lumen Assistant Dock Button */}
            <Link
              to={`/app/p/${plannerId}/lumen` as any}
              preload="intent"
              onClick={(e) => {
                if (dockHidden) {
                  e.preventDefault();
                  toggleDock(false);
                  return;
                }
                if (isLongPressTriggered.current) {
                  e.preventDefault();
                  return;
                }
                haptics.selection();
                sounds.toggle();
              }}
              className={cn(
                "press relative flex flex-col items-center justify-center flex-1 h-[46px] rounded-full transition-all duration-150 cursor-pointer select-none group",
                lumenOpen ? "text-white" : "text-white/65 hover:text-white"
              )}
              title="Open Lumen Assistant"
              aria-label="Open Lumen Assistant"
            >
              {lumenOpen && <LiquidGlassPillBean layoutId="activeDockNavPill" />}
              <LumenOrbIcon className="w-[19px] h-[19px] relative z-10" animated={lumenOpen} />
              <span
                className={cn(
                  "text-[10px] font-['Samsung_Sharp_Sans',_sans-serif] tracking-tight relative z-10 leading-none mt-1 transition-colors duration-150",
                  lumenOpen ? "text-white font-semibold" : "text-white/65 group-hover:text-white font-medium"
                )}
              >
                Lumen
              </span>
            </Link>

            {/* Sidebar Drawer Menu Trigger */}
            <button
              type="button"
              onClick={(e) => {
                if (dockHidden) {
                  e.stopPropagation();
                  toggleDock(false);
                  return;
                }
                if (isLongPressTriggered.current) {
                  return;
                }
                haptics.medium();
                setOpenMobile(true);
              }}
              className={cn(
                "press relative flex flex-col items-center justify-center flex-1 h-[46px] rounded-full transition-all duration-150 cursor-pointer select-none group",
                openMobile || isProfileActive ? "text-white" : "text-white/65 hover:text-white"
              )}
              title="Open Navigation Menu"
              aria-label="Open Navigation Menu"
            >
              {(openMobile || isProfileActive) && (
                <div className="bg-white/[0.12] absolute inset-0 rounded-full pointer-events-none z-0" />
              )}
              <Menu className="w-[18px] h-[18px] relative z-10 transition-colors duration-150 stroke-[1.8] group-hover:scale-105" />
              <span
                className={cn(
                  "text-[10px] font-['Samsung_Sharp_Sans',_sans-serif] tracking-tight relative z-10 leading-none mt-1 transition-colors duration-150",
                  openMobile || isProfileActive ? "text-white font-semibold" : "text-white/65 group-hover:text-white font-medium"
                )}
              >
                Menu
              </span>
            </button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}
