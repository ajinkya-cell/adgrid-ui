import { NextResponse } from "next/server";
import { CONTACT } from "@/app/contact/contact.config";

export const dynamic = "force-dynamic";

// Sends the contact page's paper-plane message to my inbox through Resend.
//
// Needs, in .env.local (and in the host's env for production):
//   RESEND_API_KEY      required. Without it this answers 503 and the page falls back to mailto.
//   CONTACT_TO_EMAIL    optional, defaults to CONTACT.email.
//   CONTACT_FROM_EMAIL  optional, defaults to Resend's test sender, which can only
//                       deliver to the Resend account's own address. Use an address on
//                       a domain verified in Resend to send from your own domain.

const LIMIT = 5; // messages per IP per window
const WINDOW_MS = 10 * 60 * 1000;
// Best effort only: on serverless each instance keeps its own map.
const hits = new Map<string, number[]>();

function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > LIMIT;
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim();
  const message = String(body.message ?? "").trim();
  const honeypot = String(body.company ?? "");

  // Bots fill every field; people never see this one. Pretend it worked.
  if (honeypot) return NextResponse.json({ ok: true });

  if (!name || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200 || !message || message.length > 5000) {
    return NextResponse.json({ error: "invalid" }, { status: 422 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(ip)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "not_configured" }, { status: 503 });

  const to = process.env.CONTACT_TO_EMAIL || CONTACT.email;
  const from = process.env.CONTACT_FROM_EMAIL || "void/ui contact <onboarding@resend.dev>";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: email,
        subject: `A paper plane from ${name}`,
        text: `${message}\n\n— ${name} (${email})`,
        html: `<p style="white-space:pre-wrap;font-size:15px;line-height:1.6">${escape(message)}</p><p style="color:#666">— ${escape(name)} (<a href="mailto:${escape(email)}">${escape(email)}</a>)</p>`,
      }),
    });
    if (!res.ok) {
      console.error("contact: resend failed", res.status, await res.text().catch(() => ""));
      return NextResponse.json({ error: "send_failed" }, { status: 502 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("contact: resend error", err);
    return NextResponse.json({ error: "send_failed" }, { status: 502 });
  }
}
