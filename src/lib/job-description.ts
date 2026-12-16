import "server-only";

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/* A job description from a file the visitor attached or a link they pasted,
   as plain text for the fit brief. Files: PDF, Word (.docx) or text.
   Links: fetched server-side with the guards a fetch-on-behalf-of-a-visitor
   needs (public http(s) hosts only, every redirect re-checked, short timeout,
   capped size), preferring the JobPosting structured data most job boards
   embed. Text is capped so a description fits in a chat message. */

export const JD_MAX_CHARS = 6000;
const MAX_BYTES = 5 * 1024 * 1024;

export type JobDescription = { title: string; text: string };

const clean = (s: string) =>
  s
    .replace(/\r/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim()
    .slice(0, JD_MAX_CHARS);

const titleFromName = (name: string) =>
  name.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim().slice(0, 120) || "Job description";

export async function extractFromFile(file: File): Promise<JobDescription> {
  if (file.size > MAX_BYTES) throw new JdError("That file's over 5 MB. Try a smaller one, or paste the text.");
  const name = file.name.toLowerCase();
  const buf = new Uint8Array(await file.arrayBuffer());
  let text = "";
  if (name.endsWith(".pdf") || file.type === "application/pdf") {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(buf);
    const out = await extractText(pdf, { mergePages: true });
    text = Array.isArray(out.text) ? out.text.join("\n") : out.text;
  } else if (name.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    text = (await mammoth.extractRawText({ buffer: Buffer.from(buf) })).value;
  } else if (/\.(txt|md|markdown)$/.test(name) || file.type.startsWith("text/")) {
    text = new TextDecoder().decode(buf);
  } else {
    throw new JdError("I can read PDF, Word (.docx) or text files.");
  }
  text = clean(text);
  if (text.length < 80) throw new JdError("I couldn't find much text in that file. Try pasting the description instead.");
  return { title: titleFromName(file.name), text };
}

/* ── Links ──────────────────────────────────────────────────────────────── */

function privateAddress(ip: string) {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
    );
  }
  const v6 = ip.toLowerCase();
  return v6 === "::1" || v6 === "::" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe80") || v6.startsWith("::ffff:");
}

async function assertPublic(url: URL) {
  if (!/^https?:$/.test(url.protocol)) throw new JdError("That link needs to start with http or https.");
  if (url.username || url.password) throw new JdError("I can't open links with credentials in them.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new JdError("I can only open public links.");
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (!addresses.length || addresses.some((a) => privateAddress(a.address))) throw new JdError("I can only open public links.");
}

const decode = (s: string) =>
  s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));

function htmlToText(html: string) {
  return decode(
    html
      .replace(/<(script|style|noscript|svg|head|nav|footer)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section)[^>]*>/gi, "\n")
      .replace(/<li[^>]*>/gi, "\n- ")
      .replace(/<[^>]+>/g, " "),
  );
}

/** The JobPosting in a page's JSON-LD, when the job board provides one. */
function jobPostingIn(html: string): JobDescription | null {
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(m[1]);
      const items = (Array.isArray(data) ? data : data["@graph"] ?? [data]) as Record<string, unknown>[];
      const job = items.find((d) => d?.["@type"] === "JobPosting");
      if (job && typeof job.description === "string") {
        const org = (job.hiringOrganization as { name?: string } | undefined)?.name;
        const title = [job.title, org].filter(Boolean).join(" at ");
        return { title: String(title || "Job posting").slice(0, 120), text: clean(htmlToText(job.description)) };
      }
    } catch {
      /* not JSON we can use; try the next one */
    }
  }
  return null;
}

/** Fetches a public page through the same guards (public hosts only, every
 *  redirect re-checked, short timeout, capped size). Returns the final URL,
 *  the raw HTML and the page title. Used for job postings and research. */
async function fetchPublic(raw: string): Promise<{ url: URL; html: string; title: string }> {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new JdError("That doesn't look like a link.");
  }
  for (let hop = 0; hop < 4; hop++) {
    await assertPublic(url);
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: { "user-agent": "Mozilla/5.0 (compatible; FolioPortfolioAgent/1.0)", accept: "text/html,text/plain" },
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = new URL(res.headers.get("location")!, url);
      continue;
    }
    if (!res.ok) throw new JdError(`That page answered with ${res.status}.`);
    const type = res.headers.get("content-type") ?? "";
    if (!/text\/html|text\/plain/.test(type)) throw new JdError("That link isn't a web page I can read.");
    if (Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) throw new JdError("That page is too large to read.");
    const html = (await res.text()).slice(0, MAX_BYTES);
    const title = decode(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "").trim().slice(0, 160) || url.hostname;
    return { url, html, title };
  }
  throw new JdError("That link redirected too many times.");
}

/** Any public page as readable text, for research (lib/visitor-context). */
export async function fetchPublicPage(raw: string, maxChars = 8000): Promise<{ url: string; title: string; text: string }> {
  const { url, html, title } = await fetchPublic(raw);
  const posting = jobPostingIn(html);
  const text = (posting?.text ?? clean(htmlToText(html))).slice(0, maxChars);
  return { url: url.toString(), title: posting?.title ?? title, text };
}

export async function fetchPosting(raw: string): Promise<JobDescription> {
  if (/(^|\.)linkedin\.com(\/|$)/.test(raw.trim().replace(/^https?:\/\/(www\.)?/, ""))) {
    throw new JdError("LinkedIn doesn't let me read its job pages. Paste the description or attach it as a file instead.");
  }
  const { url, html, title } = await fetchPublic(raw);
  const posting = jobPostingIn(html);
  if (posting && posting.text.length >= 80) return posting;
  const text = clean(htmlToText(html));
  if (text.length < 200) throw new JdError("I couldn't find the description on that page (it may load with JavaScript). Paste it or attach it instead.");
  return { title: title || url.hostname, text };
}

/** A failure worth showing the visitor as-is. */
export class JdError extends Error {}
