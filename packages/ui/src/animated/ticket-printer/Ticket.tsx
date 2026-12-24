"use client";

import type { CSSProperties } from "react";
import { motion } from "framer-motion";
import { barcode, buildTime, firstLine, ticketDate, ticketNumber } from "./format";
import type { Deploy } from "./types";

// One ticket off the roll, laid out like a train ticket: where the code left from and where it
// arrived, then a tear-off stub with the number and barcode. A failed build never arrives, so its
// arrow breaks and everything prints in red. The rubber stamp lands across the tear line.
//
// Sized by its parent; all type is in cqw of the printer, so it scales with it. The notches are cut
// from the paper, not drawn, so two tickets on the strip share a round hole at each side.

const NOTCH = "1.75cqw";
const cut = (at: string) => `radial-gradient(circle at ${at}, #0000 ${NOTCH}, #000 calc(${NOTCH} + 0.5px))`;
const MASK = ["0 0", "100% 0", "0 100%", "100% 100%"].map(cut).join(", ");

const PAPER: CSSProperties = {
  mask: MASK,
  WebkitMask: MASK,
  maskComposite: "intersect",
  WebkitMaskComposite: "source-in",
  background:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' seed='7'/%3E%3CfeColorMatrix values='0 0 0 0 0.35 0 0 0 0 0.3 0 0 0 0 0.22 0 0 0 0.09 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23f)'/%3E%3C/svg%3E\"), linear-gradient(180deg, #f4f0e7, #ebe5d8)",
};

// Stamp ink doesn't take evenly: a noise mask knocks small gaps out of it.
const INK_MASK =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='90' height='90'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='1.1' numOctaves='2' seed='3'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -3.2 0 0 0 2.5'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

const INK = { ready: "#1d1b18", building: "#1d1b18", error: "#a5261c", canceled: "#77726a" } as const;
const OK = { word: "OK", spoken: "deployed", color: "#1c8a4a", size: "6.3cqw", right: "12.6cqw", top: "14.3cqw" };
const STAMP = {
  ready: OK,
  building: OK,
  error: { word: "FAILED", spoken: "build error", color: "#c8281c", size: "4.1cqw", right: "7.4cqw", top: "15.6cqw" },
  canceled: { word: "VOID", spoken: "canceled", color: "#6f6a62", size: "5cqw", right: "10cqw", top: "15cqw" },
} as const;

/** The route and stub number shrink to fit before anything is cut off. */
const ROUTE_SIZE = 6.1;
const ROUTE_FITS = 14;

const FIELD = "text-[2.65cqw] font-medium leading-[1.45] whitespace-nowrap";
const VALUE = "block text-[3.05cqw] font-bold";

export interface TicketProps {
  deploy: Deploy;
  /** False until the printer stamps it; flips to true with a thunk. */
  stamped: boolean;
  /** An earlier deploy (focusing its link feeds the history out). */
  history?: boolean;
  /** Links take pointer clicks only while true. */
  interactive?: boolean;
  still?: boolean;
}

export function Ticket({ deploy, stamped, history = false, interactive = true, still = false }: TicketProps) {
  const stamp = STAMP[deploy.status];
  const arrived = deploy.status === "ready" || deploy.status === "building";
  const { day, clock } = ticketDate(deploy.date);
  const message = firstLine(deploy.message) ?? "Manual deploy";
  const sha = deploy.sha?.slice(0, 7);
  const took = buildTime(deploy.duration);
  const number = ticketNumber(deploy);
  const from = deploy.branch ?? deploy.project ?? "deploy";
  const to = deploy.target;
  const routeSize = Math.max(3.9, ROUTE_SIZE * Math.min(1, ROUTE_FITS / (from.length + (to?.length ?? 0))));
  const label = [stamp.spoken, message, deploy.project, day && clock ? `${day} ${clock}` : null].filter(Boolean).join(" · ");

  return (
    <div className="absolute inset-0">
      {/* Shadow on whatever is behind the paper. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-[3%] bottom-[-3%] top-[6%] rounded-[2cqw] bg-black/45 blur-[1.6cqw]" />

      <div aria-hidden className="absolute inset-0 font-mono" style={{ ...PAPER, color: INK[deploy.status] }}>
        {/* Perforation to the ticket above. */}
        <div className="absolute inset-x-[2.6cqw] top-0 border-t-[0.4cqw] border-dotted border-[#1d1b18]/40" />

        <div
          className="absolute left-[4.8cqw] top-[4.4cqw] flex w-[59.5cqw] items-center gap-[2.1cqw] font-extrabold leading-[1.25] tracking-[-0.065em]"
          style={{ fontSize: `${routeSize}cqw` }}
        >
          <span className="min-w-0 truncate pr-[0.06em]">{from}</span>
          {to && (
            <>
              <svg viewBox="0 0 34 18" fill="none" stroke="currentColor" strokeWidth="3.4" className="w-[1.2em] shrink-0">
                <path d={arrived ? "M0 9h30M22 1.5 30 9l-8 7.5" : "M0 9h11M23 9h11M12.5 2.5l9 13M21.5 2.5l-9 13"} />
              </svg>
              <span className="shrink-0">{to}</span>
            </>
          )}
        </div>

        <p className="absolute left-[4.8cqw] top-[14.6cqw] line-clamp-2 w-[49cqw] text-balance text-[3.3cqw] font-bold leading-[1.35] tracking-[-0.02em]">{message}</p>

        {day && (
          <div className={`${FIELD} absolute bottom-[4.4cqw] left-[4.8cqw]`}>
            {day}
            <span className={VALUE}>{clock}</span>
          </div>
        )}
        {took && (
          <div className={`${FIELD} absolute bottom-[4.4cqw] left-[23.5cqw]`}>
            Build
            <span className={VALUE}>{took}</span>
          </div>
        )}
        {sha && (
          <div className={`${FIELD} absolute bottom-[4.4cqw] left-[40cqw]`}>
            Commit
            <span className={VALUE}>{sha}</span>
          </div>
        )}

        {/* The stub. */}
        <div className="absolute bottom-[2.6cqw] left-[66.5cqw] top-[2.6cqw] border-l-[0.4cqw] border-dashed border-[#1d1b18]/40" />
        <span
          className="absolute left-[70cqw] top-[4.4cqw] font-extrabold leading-[1.25] tracking-[-0.065em]"
          style={{ fontSize: `${ROUTE_SIZE * Math.min(1, 4 / number.length)}cqw`, lineHeight: `${ROUTE_SIZE * 1.25}cqw` }}
        >
          {number}
        </span>
        <div className="absolute bottom-[5.2cqw] left-[70cqw] right-[4cqw] flex h-[9cqw] gap-[0.5cqw]">
          {barcode(deploy.id).map((w, i) => (
            <span key={i} className="bg-current" style={{ flex: `${w} 0 0` }} />
          ))}
        </div>

        <motion.div
          className="absolute rounded-[1.95cqw] border-[0.65cqw] border-current p-[0.6cqw] mix-blend-multiply"
          style={{ color: stamp.color, right: stamp.right, top: stamp.top, maskImage: INK_MASK, WebkitMaskImage: INK_MASK }}
          initial={false}
          animate={stamped ? { opacity: 0.88, scale: 1, rotate: -10 } : { opacity: 0, scale: 1.7, rotate: -4 }}
          transition={still || !stamped ? { duration: 0 } : { type: "spring", stiffness: 900, damping: 30, mass: 0.6 }}
        >
          <div
            className="rounded-[1.1cqw] border-[0.33cqw] border-current px-[2.8cqw] pb-[1.5cqw] pt-[1.7cqw] font-sans font-extrabold leading-none"
            style={{ fontSize: stamp.size }}
          >
            {stamp.word}
          </div>
        </motion.div>
      </div>

      {deploy.url && (
        <a
          href={deploy.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label}
          data-tp-history={history ? "" : undefined}
          className="absolute inset-0 rounded-[1.4cqw] outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-white/50"
          style={{ pointerEvents: !history || interactive ? "auto" : "none" }}
        />
      )}
    </div>
  );
}
