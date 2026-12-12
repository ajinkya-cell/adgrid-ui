"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Calendar, MessageSquare } from "lucide-react";
import { HugeiconsIcon } from "@hugeicons/react";
import { GithubIcon, Linkedin02Icon, NewTwitterIcon } from "@hugeicons/core-free-icons";
import { PixelButton, SegmentedControl } from "@adgrid-ui/ui";
import { RoughHandwriting } from "@ui/animated/roughly/RoughHandwriting";
import { CalBooker } from "./CalBooker";
import { CONTACT } from "./contact.config";
import { PaperPlane } from "./PaperPlane";
import { LocalSky } from "./ContactLive";
import { BuiltWith, InspirationMarquee, Reel, SweepName, WorkCard } from "./ContactPieces";
import { useBlast } from "@/components/site/blast/BlastProvider";
import { registry } from "@/registry";
import "./contact.css";

// Flat surfaces only: a hairline edge and a slightly lit top border, no drop shadow, no bevel.
const CARD = "rounded-2xl border border-white/[0.06] border-t-white/[0.09] bg-[#0c0c0d]";
const EASE = [0.32, 0.72, 0, 1] as const;

type Mode = "call" | "message";

export function ContactView() {
  const [mode, setMode] = useState<Mode>("call");
  const reduceMotion = useReducedMotion() ?? false;
  const { settled, arrival, warp } = useBlast();
  const [shown, setShown] = useState(false);
  const [rested, setRested] = useState(false);

  // `/contact?tab=message` opens straight on the form.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tab") === "message") setMode("message");
  }, []);

  // Sections rise in (transitions.dev 18) once the blast has burned away, or right away
  // on a direct visit. After the stagger, drop the transforms so nothing stays layered.
  useEffect(() => {
    if (!settled) {
      setShown(false);
      setRested(false);
      return;
    }
    const raf = requestAnimationFrame(() => setShown(true));
    const t = setTimeout(() => setRested(true), 1200);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [settled, arrival]);

  // void-lint-ignore: #09090b is the docs site page background, shared with /issues
  return (
    <main className="contact-page flex min-h-screen justify-center overflow-x-hidden bg-[#09090b] px-4 pb-24 pt-24 font-inter text-neutral-300 sm:px-6 sm:pt-28">
      <div className={`t-stagger w-full max-w-5xl ${shown ? "is-shown" : ""} ${rested ? "is-settled" : ""}`}>
        {/* ── The guy behind this ─────────────────────────────── */}
        <header className="grid items-center gap-12 md:grid-cols-[1.3fr_1fr]">
          <div className="t-stagger-line t-stagger-line--1 min-w-0 space-y-3">
            <h1 className="text-4xl font-semibold tracking-[-0.035em] text-neutral-50 sm:text-6xl">
              <span className="mb-3 block -rotate-2 pl-1" aria-hidden="true">
                <RoughHandwriting font="reenie-beanie" color="#d4d4d4" fontSize={34} strokeWidth={0.5} className="inline-flex">
                  I am
                </RoughHandwriting>
              </span>
              <span className="sr-only">I am </span>
              <SweepName>{CONTACT.name}</SweepName>
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-neutral-400">
              Design engineer. I build interfaces that have weight: springs, shaders, sound and a lot of bevels.
            </p>
            <p className="flex items-baseline gap-2 pt-1 text-sm text-neutral-400">
              <Reel value={String(registry.length)} start={shown} className="text-2xl font-semibold tracking-[-0.02em] text-neutral-100" />
              components shipped so far
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-3">
              <PixelButton
                pixelColor="#ffa62b"
                aria-label="See my portfolio (leaves for ajinkya.org)"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  warp(CONTACT.portfolio, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
                }}
              >
                <span className="inline-flex items-center gap-2">
                  See my portfolio <ArrowUpRight className="size-3.5" />
                </span>
              </PixelButton>
              <SocialLink href={CONTACT.socials.github} label="GitHub">
                <HugeiconsIcon icon={GithubIcon} />
              </SocialLink>
              <SocialLink href={CONTACT.socials.linkedin} label="LinkedIn">
                <HugeiconsIcon icon={Linkedin02Icon} />
              </SocialLink>
              <SocialLink href={CONTACT.socials.x} label="X">
                <HugeiconsIcon icon={NewTwitterIcon} />
              </SocialLink>
            </div>
          </div>
          <div className="t-stagger-line t-stagger-line--2">
            <BuiltWith />
          </div>
        </header>

        {/* ── Things I've done ───────────────────────────────── */}
        <section className="t-stagger-line t-stagger-line--3 mt-20 space-y-4" aria-labelledby="work-heading">
          <SectionHead id="work-heading">Things I&apos;ve done</SectionHead>
          <div className="grid gap-3 sm:grid-cols-3">
            {CONTACT.work.map((item) => (
              <WorkCard key={item.title} item={item} />
            ))}
          </div>
        </section>

        {/* ── Let's talk ─────────────────────────────────────── */}
        <section className="t-stagger-line t-stagger-line--4 mt-16 space-y-6" aria-labelledby="talk-heading">
          <SectionHead id="talk-heading">Let&apos;s talk</SectionHead>
          <LocalSky start={shown} />

          <div className="pt-4">
            <InspirationMarquee />
          </div>

          <div className="flex justify-center pt-2">
            <SegmentedControl
              aria-label="How do you want to get in touch?"
              size="lg"
              options={[
                { value: "call", label: "Book a call", icon: <Calendar /> },
                { value: "message", label: "Send a message", icon: <MessageSquare /> },
              ]}
              value={mode}
              onValueChange={(v) => setMode(v as Mode)}
            />
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={mode}
              initial={{ opacity: 0, y: reduceMotion ? 0 : 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduceMotion ? 0 : -4, transition: { duration: 0.15, ease: [0.4, 0, 1, 1] } }}
              transition={{ duration: 0.26, ease: EASE }}
            >
              {mode === "call" ? (
                <div className={`${CARD} h-[700px] overflow-hidden`}>
                  <CalBooker />
                </div>
              ) : (
                <PaperPlane />
              )}
            </motion.div>
          </AnimatePresence>
        </section>

      </div>
    </main>
  );
}

function SectionHead({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div className="border-b border-white/[0.08] pb-2">
      <h2 id={id} className="text-xs uppercase tracking-widest text-neutral-400">
        {children}
      </h2>
    </div>
  );
}


function SocialLink({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className="inline-flex size-10 items-center justify-center rounded-lg text-neutral-400 outline-white/40 outline-offset-2 transition-colors duration-150 hover:text-white focus-visible:outline focus-visible:outline-1 [&_svg]:size-[22px]"
    >
      {children}
    </a>
  );
}




