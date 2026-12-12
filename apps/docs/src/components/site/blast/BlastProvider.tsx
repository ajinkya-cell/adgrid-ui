"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { PixelBlast, playBoom, type BlastMode } from "./pixelBlast";

type Blast = {
  /** Blow up the current page from `origin` (viewport px) and land on `href`. */
  detonate: (href: string, origin: { x: number; y: number }) => void;
  /** Jump to hyperspace from `origin` and leave for an external `url`. */
  warp: (url: string, origin: { x: number; y: number }) => void;
  /** Collapse the page into its centre and land on `href`. */
  implode: (href: string) => void;
  /** False while a blast still covers the screen; pages use it to hold their entrance. */
  settled: boolean;
  /** Bumps each time a blast reveals a page, so entrances can replay. */
  arrival: number;
};

const BlastContext = createContext<Blast | null>(null);

export function useBlast() {
  const ctx = useContext(BlastContext);
  if (!ctx) throw new Error("useBlast must be used inside <BlastProvider>");
  return ctx;
}

export function BlastProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const blastRef = useRef<PixelBlast | null>(null);
  const targetRef = useRef<string | null>(null);
  const pendingRef = useRef<{ mode: BlastMode; href: string; origin: { x: number; y: number } } | null>(null);
  const [active, setActive] = useState(false);
  const [settled, setSettled] = useState(true);
  const [arrival, setArrival] = useState(0);

  // The route has changed under the cover: let the reveal start.
  useEffect(() => {
    if (targetRef.current && pathname === targetRef.current) blastRef.current?.release();
  }, [pathname]);

  useEffect(() => () => blastRef.current?.cancel(), []);

  const clear = useCallback(() => {
    blastRef.current?.cancel();
    blastRef.current = null;
    pendingRef.current = null;
    targetRef.current = null;
    setActive(false);
    setSettled(true);
  }, []);

  // Coming back from a warp with the back button restores this page from the
  // bfcache with the white-out still up: clear it.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) clear();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [clear]);

  const run = useCallback(
    (mode: BlastMode, href: string, origin: { x: number; y: number }) => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        if (mode === "warp") window.location.assign(href);
        else router.push(href);
        return;
      }
      if (pendingRef.current) return;
      if (mode !== "warp") router.prefetch(href);
      targetRef.current = href;
      pendingRef.current = { mode, href, origin };
      setActive(true);
      setSettled(false);
      playBoom(mode);
      if (mode === "detonate") shake();
    },
    [router],
  );

  // Start once the canvas is actually mounted.
  useEffect(() => {
    const canvas = canvasRef.current;
    const job = pendingRef.current;
    if (!active || !canvas || !job || blastRef.current?.done === false) return;
    const { mode, href, origin } = job;
    const blast = new PixelBlast(
      canvas,
      mode,
      origin,
      () => {
        if (mode === "warp") {
          window.location.assign(href);
          // If this page is ever restored (back button), this timer resumes with it
          // and clears the white-out. If we really left, it never fires.
          setTimeout(clear, 1200);
          return;
        }
        window.scrollTo(0, 0);
        if (window.location.pathname === href) blast.release();
        else router.push(href);
        // Never get stuck behind the smoke if navigation stalls.
        setTimeout(() => blast.release(), 6000);
      },
      () => {
        setSettled(true);
        setArrival((n) => n + 1);
      },
      () => {
        pendingRef.current = null;
        targetRef.current = null;
        setActive(false);
      },
    );
    blastRef.current = blast;
  }, [active, router, clear]);

  const value = useMemo<Blast>(
    () => ({
      detonate: (href, origin) => run("detonate", href, origin),
      warp: (url, origin) => run("warp", url, origin),
      implode: (href) => run("implode", href, { x: window.innerWidth / 2, y: window.innerHeight / 2 }),
      settled,
      arrival,
    }),
    [run, settled, arrival],
  );

  return (
    <BlastContext.Provider value={value}>
      {children}
      {active && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="fixed inset-0 z-[9999] h-full w-full"
          style={{ imageRendering: "pixelated" }}
        />
      )}
    </BlastContext.Provider>
  );
}

// A short, decaying shake on the page content (never on fixed chrome, which a transform would trap).
function shake() {
  const el = document.getElementById("site-content");
  if (!el) return;
  const frames: Keyframe[] = [];
  for (let i = 0; i <= 10; i++) {
    const k = 1 - i / 10;
    frames.push({ transform: i === 10 ? "none" : `translate(${(Math.random() - 0.5) * 18 * k}px, ${(Math.random() - 0.5) * 18 * k}px)` });
  }
  el.animate(frames, { duration: 420, easing: "linear" });
}
