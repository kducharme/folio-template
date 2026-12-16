"use client";

/* The client half of /api/track. Fire-and-forget: tracking never blocks or
   breaks the page. */

export type TrackEvent =
  | "block_opened"
  | "block_closed"
  | "restyle_requested"
  | "link_clicked"
  | "prompt_suggested_clicked"
  | "chip_clicked"
  | "chat_sent"
  | "panel_toggled";

function send(payload: unknown, beacon = false) {
  const body = JSON.stringify(payload);
  if (beacon && typeof navigator !== "undefined" && navigator.sendBeacon) {
    navigator.sendBeacon("/api/track", body);
    return Promise.resolve(null);
  }
  return fetch("/api/track", {
    method: "POST",
    body,
    keepalive: true,
    headers: { "content-type": "application/json" },
  }).catch(() => null);
}

export function track(type: TrackEvent, data?: Record<string, unknown>) {
  void send({ kind: "event", type, path: window.location.pathname, data });
}

export async function trackViewStart(path: string): Promise<string | null> {
  const res = await send({ kind: "view", path });
  if (!res || !res.ok) return null;
  const json = (await res.json().catch(() => null)) as { id?: string } | null;
  return json?.id ?? null;
}

export function trackViewEnd(id: string, durationMs: number, beacon = false) {
  void send({ kind: "view_end", id, durationMs: Math.round(durationMs) }, beacon);
}
