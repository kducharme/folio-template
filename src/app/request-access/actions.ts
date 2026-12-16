"use server";

import { after } from "next/server";
import { z } from "zod";

import { createAccessRequest, notifyWebhook } from "@/lib/access-requests";
import { requestIpHash } from "@/lib/request-ip";

export type RequestField = "name" | "email" | "company" | "role" | "linkedin" | "message";
export type RequestState = {
  fieldErrors?: Partial<Record<RequestField, string>>;
  error?: string;
  values?: Partial<Record<RequestField, string>>;
  /** Sent: the form gives way to the thank-you. */
  sent?: { email: string };
};

/** A LinkedIn profile, typed with or without https://. */
const linkedin = z
  .string()
  .trim()
  .max(300)
  .transform((s) => (s && !/^https?:\/\//i.test(s) ? `https://${s}` : s))
  .refine((s) => !s || /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/\S+$/i.test(s), "That doesn't look like a LinkedIn link.");

const form = z.object({
  name: z.string().trim().min(1, "Tell me your name.").max(120),
  email: z.email("That email doesn't look right.").max(200),
  company: z.string().trim().min(1, "Which company are you with?").max(160),
  role: z.string().trim().min(1, "What's your role there?").max(160),
  linkedin,
  message: z.string().trim().max(1000, "Keep it under 1,000 characters."),
});

const FIELDS: RequestField[] = ["name", "email", "company", "role", "linkedin", "message"];

export async function requestAccess(_prev: RequestState, data: FormData): Promise<RequestState> {
  const raw = Object.fromEntries(FIELDS.map((k) => [k, String(data.get(k) ?? "")])) as Record<RequestField, string>;
  /* The honeypot: a field people never see. A bot that fills it is told
     it worked, and nothing is saved. */
  if (String(data.get("website") ?? "").trim()) return { sent: { email: raw.email.trim() } };

  const parsed = form.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: RequestState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) fieldErrors[issue.path[0] as RequestField] ??= issue.message;
    return { fieldErrors, values: raw };
  }
  const saved = await createAccessRequest(parsed.data, await requestIpHash());
  if (!saved.ok) {
    return { error: "You've sent a few requests already. Give it an hour and try again.", values: raw };
  }
  after(() => notifyWebhook(saved.request));
  return { sent: { email: saved.request.email } };
}
