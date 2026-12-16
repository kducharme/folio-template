/* A job description travels inside the visitor's message, wrapped in a
   marker, so the agent reads the full text while the thread shows a compact
   attachment chip instead of a wall of it (components/chat/message-view). */

export type JdAttachment = { title: string; text: string };

const OPEN = /^\[\[job-description title="([^"]*)"\]\]\n([\s\S]*?)\n\[\[\/job-description\]\]\n*/;

export function withAttachment(att: JdAttachment, message: string) {
  const title = att.title.replace(/["\n]/g, "'").slice(0, 120);
  return `[[job-description title="${title}"]]\n${att.text}\n[[/job-description]]\n\n${message.trim()}`;
}

export function splitAttachment(text: string): { attachment: JdAttachment | null; message: string } {
  const m = OPEN.exec(text);
  if (!m) return { attachment: null, message: text };
  return { attachment: { title: m[1], text: m[2] }, message: text.slice(m[0].length) };
}

/* A citation the visitor clicked travels the same way: a marker ahead of
   their message, so the agent knows which passage they mean and the thread
   shows a small quote chip. */

export type Citation = { id: string; label: string; quote: string };

const CITE = /^\[\[cite id="([^"]*)" label="([^"]*)" quote="([^"]*)"\]\]\n*/;
const clean = (s: string, n: number) => s.replace(/["\n]/g, "'").slice(0, n);

export function withCitation(c: Citation, message: string) {
  return `[[cite id="${clean(c.id, 120)}" label="${clean(c.label, 120)}" quote="${clean(c.quote, 80)}"]]\n${message.trim()}`;
}

export function splitCitation(text: string): { citation: Citation | null; message: string } {
  const m = CITE.exec(text);
  if (!m) return { citation: null, message: text };
  return { citation: { id: m[1], label: m[2], quote: m[3] }, message: text.slice(m[0].length) };
}
