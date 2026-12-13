"use client";

import { useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { CONTACT } from "./contact.config";

// clearing: the writing fades out (transitions.dev 18, quiet exit)
// folding:  the sheet folds along its creases into a dart
// flying:   the folded paper itself pulls back, then shoots off in a straight line
// done:     only now the pixel plane shows, with the result (01 card resize, 18 reveal)
type Stage = "writing" | "clearing" | "folding" | "flying" | "done";
type Result = "sent" | "mailto" | "failed";

const CLEAR_MS = 200;
const FOLD_MS = 900;
const FLY_MS = 820;

export function PaperPlane() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [company, setCompany] = useState(""); // honeypot
  const [stage, setStage] = useState<Stage>("writing");
  const [result, setResult] = useState<Result>("sent");
  const boxRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [boxH, setBoxH] = useState<number | null>(null);

  // Card resize: keep the box at its current height across the swap, then ease
  // to the new content's height.
  const lastH = useRef(0);
  useLayoutEffect(() => {
    const inner = innerRef.current;
    if (!inner) return;
    const h = inner.offsetHeight;
    if (lastH.current && Math.abs(h - lastH.current) > 1) {
      setBoxH(lastH.current);
      requestAnimationFrame(() => requestAnimationFrame(() => setBoxH(h)));
      const t = setTimeout(() => setBoxH(null), 450);
      lastH.current = h;
      return () => clearTimeout(t);
    }
    lastH.current = h;
    return undefined;
  }, [stage]);

  const mailtoUrl = () => {
    const subject = `A paper plane from ${name.trim()}`;
    const body = `${message.trim()}\n\n— ${name.trim()}${email.trim() ? ` (${email.trim()})` : ""}`;
    return `mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  // Send for real through /api/contact; fall back to the mail app if it isn't set up.
  const send = async (): Promise<Result> => {
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message, company }),
      });
      if (res.ok) return "sent";
      if (res.status === 503) return "mailto";
      return "failed";
    } catch {
      return "failed";
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const sending = send();
    const finish = async () => {
      const r = await sending;
      if (r === "mailto") window.location.href = mailtoUrl();
      setResult(r);
      setStage("done");
    };

    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish();
      return;
    }
    setStage("clearing");
    await wait(CLEAR_MS);
    setStage("folding");
    await wait(FOLD_MS);
    setStage("flying");
    await wait(FLY_MS);
    finish();
  };

  const again = (keep: boolean) => {
    if (!keep) setMessage("");
    setStage("writing");
  };

  return (
    <div ref={boxRef} className="plane-box mx-auto max-w-3xl" style={boxH == null ? undefined : { height: boxH }}>
      <div ref={innerRef}>
        {stage === "done" ? (
          <Landed result={result} mailto={mailtoUrl()} onAgain={again} />
        ) : (
          <form onSubmit={submit} className="plane-form" data-stage={stage} aria-label="Send me a message" aria-busy={stage !== "writing"}>
            <div className="plane-sheet">
              <span className="plane-creases" aria-hidden="true" />
              <span className="plane-shade plane-shade--l" aria-hidden="true" />
              <span className="plane-shade plane-shade--r" aria-hidden="true" />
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
                  maxLength={5000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Write it here. I'll fold it into a plane."
                  className="w-full resize-none bg-transparent text-[17px] leading-relaxed text-neutral-100 placeholder:text-neutral-600 focus:outline-none"
                />
                {/* Honeypot: hidden from people, irresistible to bots. */}
                <input
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="plane-honeypot"
                  name="company"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                />
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <label className="flex-1">
                    <span className="sr-only">Your name</span>
                    <input required maxLength={100} autoComplete="name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} className="plane-input" />
                  </label>
                  <label className="flex-1">
                    <span className="sr-only">Your email</span>
                    <input type="email" required maxLength={200} autoComplete="email" placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} className="plane-input" />
                  </label>
                  <button type="submit" disabled={stage !== "writing"} className="plane-send">
                    <PixelPlane className="h-3.5 w-[18px]" />
                    Fold &amp; send
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function Landed({ result, mailto, onAgain }: { result: Result; mailto: string; onAgain: (keep: boolean) => void }) {
  const [shown, setShown] = useState(false);
  useLayoutEffect(() => {
    const raf = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  const copy =
    result === "sent"
      ? { title: "Landed in my inbox.", body: <>Thanks for writing. I&apos;ll reply to the email you left.</> }
      : result === "mailto"
        ? { title: "Folded, thrown, over to your mail app.", body: <>It should have opened with your message ready. Hit send there and it&apos;s on its way.</> }
        : {
            title: "That plane didn't make it.",
            body: (
              <>
                Something went wrong on my side. Try again, or{" "}
                <a href={mailto} className="text-neutral-200 underline decoration-white/20 underline-offset-4 hover:decoration-white">
                  send it from your mail app
                </a>
                .
              </>
            ),
          };

  return (
    <div className={`t-stagger flex flex-col items-center gap-3 py-16 text-center ${shown ? "is-shown" : ""}`} role="status">
      <span className="t-stagger-line t-stagger-line--1">
        <PixelPlane className={`h-9 w-12 ${result === "failed" ? "rotate-[160deg] opacity-60" : ""}`} />
      </span>
      <p className="t-stagger-line t-stagger-line--2 text-lg font-medium tracking-[-0.01em] text-neutral-100">{copy.title}</p>
      <p className="t-stagger-line t-stagger-line--3 max-w-sm text-[13px] leading-relaxed text-neutral-500">{copy.body}</p>
      <span className="t-stagger-line t-stagger-line--4">
        <button
          type="button"
          onClick={() => onAgain(result === "failed")}
          className="mt-1 rounded-lg px-3 py-1.5 text-[13px] text-neutral-400 transition-colors duration-150 hover:bg-white/[0.05] hover:text-neutral-100"
        >
          {result === "failed" ? "Try again" : "Write another"}
        </button>
      </span>
    </div>
  );
}

function wait(ms: number) {
  return new Promise<void>((r) => setTimeout(r, ms));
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
