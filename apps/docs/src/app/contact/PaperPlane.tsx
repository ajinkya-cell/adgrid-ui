"use client";

import { useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { CONTACT } from "./contact.config";

type Stage = "writing" | "folding" | "flying" | "sent";

const FOLD_MS = 900;
const FLY_MS = 1100;

/**
 * "Send a message" as a sheet of paper. The fold lines are faintly printed on it
 * from the start; sending folds the sheet along them into a dart, which turns
 * into a pixel paper plane and flies off the top of the screen trailing pixels.
 * Then the mail app opens with the message filled in.
 */
export function PaperPlane() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [stage, setStage] = useState<Stage>("writing");
  const [launch, setLaunch] = useState<{ x: number; y: number } | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const openMail = () => {
    const subject = `A paper plane from ${name.trim()}`;
    const body = `${message.trim()}\n\n— ${name.trim()}${email.trim() ? ` (${email.trim()})` : ""}`;
    window.location.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      openMail();
      setStage("sent");
      return;
    }
    setStage("folding");
    setTimeout(() => {
      const r = sheetRef.current?.getBoundingClientRect();
      setLaunch(r ? { x: r.left + r.width / 2, y: r.top + r.height * 0.45 } : { x: innerWidth / 2, y: innerHeight / 2 });
      setStage("flying");
    }, FOLD_MS);
    setTimeout(() => {
      openMail();
      setStage("sent");
      setLaunch(null);
    }, FOLD_MS + FLY_MS);
  };

  const reset = () => {
    setMessage("");
    setStage("writing");
  };

  if (stage === "sent") {
    return (
      <div className="plane-sent mx-auto flex max-w-3xl flex-col items-center gap-3 py-16 text-center">
        <PixelPlane className="h-9 w-12" />
        <p className="text-lg font-medium tracking-[-0.01em] text-neutral-100">Folded, thrown, landing in my inbox.</p>
        <p className="max-w-sm text-[13px] leading-relaxed text-neutral-500">
          Your mail app should have opened with it ready to send. If not, it goes to{" "}
          <a href={`mailto:${CONTACT.email}`} className="text-neutral-200 underline decoration-white/20 underline-offset-4 hover:decoration-white">
            {CONTACT.email}
          </a>
          .
        </p>
        <button type="button" onClick={reset} className="mt-1 rounded-lg px-3 py-1.5 text-[13px] text-neutral-400 transition-colors duration-150 hover:bg-white/[0.05] hover:text-neutral-100">
          Write another
        </button>
      </div>
    );
  }

  return (
    <>
      <form onSubmit={submit} className="plane-form mx-auto max-w-3xl" data-stage={stage} aria-label="Send me a message">
        <div ref={sheetRef} className="plane-sheet">
          <span className="plane-creases" aria-hidden="true" />
          <div className="plane-content flex flex-col gap-4 p-6 sm:p-8">
            <p className="flex items-center justify-between font-geist-pixel text-[10px] uppercase tracking-[0.16em] text-neutral-500">
              <span>To · {CONTACT.name}</span>
              <span>Fold here ↓</span>
            </p>
            <label htmlFor="pp-message" className="sr-only">
              Message
            </label>
            <textarea
              id="pp-message"
              required
              rows={6}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write it here. I'll fold it into a plane."
              className="w-full resize-none bg-transparent text-[17px] leading-relaxed text-neutral-100 placeholder:text-neutral-600 focus:outline-none"
            />
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="flex-1">
                <span className="sr-only">Your name</span>
                <input
                  required
                  autoComplete="name"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="plane-input"
                />
              </label>
              <label className="flex-1">
                <span className="sr-only">Your email</span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="plane-input"
                />
              </label>
              <button type="submit" disabled={stage !== "writing"} className="plane-send">
                <PixelPlane className="h-3.5 w-[18px]" />
                Fold &amp; send
              </button>
            </div>
          </div>
        </div>
      </form>
      {launch && <Flight x={launch.x} y={launch.y} />}
    </>
  );
}

/** The thrown plane plus a trail of pixels following its path. */
function Flight({ x, y }: { x: number; y: number }) {
  const style = { left: x, top: y } as CSSProperties;
  return (
    <div aria-hidden="true" className="plane-flight" style={style}>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className="plane-trail" style={{ animationDelay: `${(i + 1) * 45}ms`, opacity: 1 - i * 0.1 } as CSSProperties} />
      ))}
      <span className="plane-flyer">
        <PixelPlane className="h-9 w-12" />
      </span>
    </div>
  );
}

// A 16×12 pixel paper plane: a light upper wing and a shaded lower flap.
function PixelPlane({ className }: { className?: string }) {
  const cells = useMemo(() => {
    const inTri = (px: number, py: number, a: number[], b: number[], c: number[]) => {
      const s = (p: number[], q: number[], r: number[]) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1]);
      const pt = [px, py];
      const d1 = s(pt, a, b), d2 = s(pt, b, c), d3 = s(pt, c, a);
      return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
    };
    const out: { x: number; y: number; fill: string }[] = [];
    for (let y = 0; y < 12; y++)
      for (let x = 0; x < 16; x++) {
        const cx = x + 0.5, cy = y + 0.5;
        if (inTri(cx, cy, [0, 5], [16, 0], [6, 7.5])) out.push({ x, y, fill: "#f5f5f5" });
        else if (inTri(cx, cy, [16, 0], [6, 7.5], [7, 12])) out.push({ x, y, fill: "#9a9aa0" });
      }
    return out;
  }, []);
  return (
    <svg viewBox="0 0 16 12" className={className} shapeRendering="crispEdges" aria-hidden="true">
      {cells.map((c) => (
        <rect key={`${c.x}-${c.y}`} x={c.x} y={c.y} width={1} height={1} fill={c.fill} />
      ))}
    </svg>
  );
}
