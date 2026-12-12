"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Calendar, Check, Copy, Github, Linkedin, MessageSquare, Send } from "lucide-react";
import { Button, SegmentedControl, TextField } from "@adgrid-ui/ui";
import { CalBooker } from "./CalBooker";
import { CONTACT, type ContactTopic } from "./contact.config";
import { BackToVoid, InspirationMarquee, PixelPortrait, Reel, WorkCard } from "./ContactPieces";
import { useBlast } from "@/components/site/blast/BlastProvider";
import { registry } from "@/registry";
import "./contact.css";

// Flat surfaces only: a hairline edge and a slightly lit top border, no drop shadow, no bevel.
const CARD = "rounded-2xl border border-white/[0.06] border-t-white/[0.09] bg-[#0c0c0d]";
const LABEL = "text-[13px] text-neutral-500";
const EASE = [0.32, 0.72, 0, 1] as const;

type Mode = "call" | "message";

export function ContactView() {
  const [topic, setTopic] = useState<ContactTopic>("project");
  const [mode, setMode] = useState<Mode>("call");
  const reduceMotion = useReducedMotion() ?? false;
  const { settled, arrival } = useBlast();
  const [shown, setShown] = useState(false);
  const [rested, setRested] = useState(false);
  const now = useNow();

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

  const time = now
    ? new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: CONTACT.timezone }).format(now)
    : "00:00";
  const available = now ? isWorkingHours(now) : false;

  // void-lint-ignore: #09090b is the docs site page background, shared with /issues
  return (
    <main className="contact-page flex min-h-screen justify-center overflow-x-hidden bg-[#09090b] px-4 pb-24 pt-24 font-inter text-neutral-300 sm:px-6 sm:pt-28">
      <div className={`t-stagger w-full max-w-5xl ${shown ? "is-shown" : ""} ${rested ? "is-settled" : ""}`}>
        <div className="t-stagger-line t-stagger-line--1">
          <InspirationMarquee />
        </div>

        {/* ── The guy behind this ─────────────────────────────── */}
        <header className="mt-14 grid gap-10 md:grid-cols-[1.4fr_1fr] md:items-end">
          <div className="t-stagger-line t-stagger-line--2 flex flex-col gap-6 sm:flex-row sm:items-end">
            <PixelPortrait start={shown} />
            <div className="min-w-0 space-y-2">
              <p className="font-geist-pixel text-[11px] uppercase tracking-[0.14em] text-[#ffa62b]">The guy behind void/ui</p>
              <h1 className="text-4xl font-semibold tracking-[-0.035em] text-neutral-50 sm:text-5xl">{CONTACT.name}</h1>
              <p className="max-w-md text-sm leading-relaxed text-neutral-400">
                Design engineer. I build interfaces that have weight: springs, shaders, sound and a lot of bevels.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <a
                  href={CONTACT.portfolio}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-neutral-100 px-4 text-[13px] font-medium text-neutral-950 outline-white/40 outline-offset-2 transition-colors duration-150 hover:bg-white focus-visible:outline focus-visible:outline-1"
                >
                  See my portfolio <ArrowUpRight className="size-3.5" />
                </a>
                <SocialLink href={CONTACT.socials.github} label="GitHub">
                  <Github />
                </SocialLink>
                <SocialLink href={CONTACT.socials.linkedin} label="LinkedIn">
                  <Linkedin />
                </SocialLink>
                <SocialLink href={CONTACT.socials.x} label="X">
                  <XGlyph />
                </SocialLink>
              </div>
            </div>
          </div>

          {/* Receipts: numbers that roll in on arrival (transitions.dev 26). */}
          <dl className="t-stagger-line t-stagger-line--3 grid grid-cols-3 gap-2">
            <Stat label="Components shipped">
              <Reel value={String(registry.length)} start={shown} />
            </Stat>
            <Stat label="Projects live">
              <Reel value={String(CONTACT.work.length).padStart(2, "0")} start={shown} />
            </Stat>
            <Stat
              label={
                <span className="flex items-center gap-1.5">
                  <span aria-hidden="true" className={`size-1.5 ${available ? "bg-[rgb(126_190_152)]" : "bg-neutral-600"}`} />
                  {available ? "Online" : "Away"} · {CONTACT.place}
                </span>
              }
            >
              <Reel value={time} start={shown} />
            </Stat>
          </dl>
        </header>

        {/* ── Things I've done ───────────────────────────────── */}
        <section className="t-stagger-line t-stagger-line--4 mt-16 space-y-4" aria-labelledby="work-heading">
          <SectionHead id="work-heading">Things I&apos;ve done</SectionHead>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CONTACT.work.map((item) => (
              <WorkCard key={item.title} item={item} />
            ))}
          </div>
        </section>

        {/* ── Let's talk ─────────────────────────────────────── */}
        <section className="t-stagger-line t-stagger-line--5 mt-16 space-y-6" aria-labelledby="talk-heading">
          <SectionHead id="talk-heading">Let&apos;s talk</SectionHead>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="flex flex-col gap-3">
              <p className={LABEL}>What brings you here?</p>
              <SegmentedControl
                aria-label="What brings you here?"
                options={CONTACT.topics.map((t) => ({ value: t.value, label: t.label }))}
                value={topic}
                onValueChange={(v) => setTopic(v as ContactTopic)}
                className="max-w-full"
              />
            </div>
            <div className="flex flex-col gap-3">
              <p className={LABEL}>Or reach me directly</p>
              <EmailCard />
            </div>
          </div>

          <div className="flex justify-center pt-4">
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
                <MessageForm topic={topic} />
              )}
            </motion.div>
          </AnimatePresence>
        </section>

        <footer className="t-stagger-line t-stagger-line--6 mt-20 flex flex-col items-center gap-3 text-center">
          <BackToVoid />
          <p className="font-geist-pixel text-[10px] uppercase tracking-[0.14em] text-neutral-600">Collapses this page back home</p>
        </footer>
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

function Stat({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-white/[0.06] border-t-white/[0.1] bg-[#0c0c0d] p-3">
      <dt className="text-[11px] leading-tight text-neutral-500">{label}</dt>
      <dd className="text-2xl font-semibold tracking-[-0.02em] text-neutral-100 sm:text-3xl">{children}</dd>
    </div>
  );
}

function EmailCard() {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(t);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT.email);
      setCopied(true);
    } catch {
      window.location.href = `mailto:${CONTACT.email}`;
    }
  };

  return (
    <div className={`${CARD} flex items-center justify-between gap-3 px-4 py-3`}>
      <div className="min-w-0">
        <p className="text-xs text-neutral-500">Email</p>
        <a
          href={`mailto:${CONTACT.email}`}
          className="block truncate text-sm font-medium text-neutral-100 outline-white/40 outline-offset-2 hover:text-white focus-visible:outline focus-visible:outline-1"
        >
          {CONTACT.email}
        </a>
      </div>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Email copied" : "Copy email"}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[13px] text-neutral-400 outline-white/40 outline-offset-2 transition-colors duration-150 hover:bg-white/[0.04] hover:text-neutral-100 focus-visible:outline focus-visible:outline-1"
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        {copied ? "Copied" : "Copy"}
      </button>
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
      className={`${CARD} inline-flex size-10 items-center justify-center rounded-xl text-neutral-400 outline-white/40 outline-offset-2 transition-colors duration-150 hover:border-white/[0.12] hover:text-neutral-100 focus-visible:outline focus-visible:outline-1 [&_svg]:size-4`}
    >
      {children}
    </a>
  );
}

function MessageForm({ topic }: { topic: ContactTopic }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const topicLabel = CONTACT.topics.find((t) => t.value === topic)?.label ?? "Hello";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const subject = `[${topicLabel}] from ${name.trim()}`;
    const body = `${message.trim()}\n\n— ${name.trim()}${email.trim() ? ` (${email.trim()})` : ""}`;
    window.location.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSent(true);
  };

  return (
    <form onSubmit={submit} className={`${CARD} mx-auto max-w-2xl space-y-5 p-5 sm:p-7`}>
      <div className="space-y-1">
        <h2 className="text-base font-semibold tracking-[-0.02em] text-neutral-100">Send a message</h2>
        <p className="text-[13px] leading-relaxed text-neutral-400">
          About: <span className="text-neutral-200">{topicLabel}</span>. Change it above if that's not right.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Name" name="name" required autoComplete="name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label="Email" name="email" type="email" required autoComplete="email" placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>

      <TextField
        label="Message"
        name="message"
        multiline
        autoResize
        rows={5}
        maxRows={12}
        required
        placeholder="What are you working on?"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
      />

      <div className="flex flex-col-reverse items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-neutral-500">
          {sent ? "Your mail app should have opened with the message ready." : "Opens your mail app with the message filled in."}
        </p>
        <Button type="submit" variant="primary" trailingIcon={<Send />}>
          Send message
        </Button>
      </div>
    </form>
  );
}

function useNow() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function isWorkingHours(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    hour: "numeric",
    hourCycle: "h23",
    timeZone: CONTACT.timezone,
  }).formatToParts(date);
  const day = parts.find((p) => p.type === "weekday")?.value;
  const hour = Number(parts.find((p) => p.type === "hour")?.value);
  return day !== "Sat" && day !== "Sun" && hour >= CONTACT.hours.start && hour < CONTACT.hours.end;
}

function XGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}
