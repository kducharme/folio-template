import { getSession } from "@/lib/auth/session";
import { extractFromFile, JdError } from "@/lib/job-description";

/* A job description the visitor attached in the composer: its text, for the
   message the composer sends (lib/attachments). Signed-in visitors only. */

export const maxDuration = 30;

export async function POST(request: Request) {
  if (!(await getSession())) return Response.json({ error: "Sign in first." }, { status: 401 });
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Attach a file." }, { status: 400 });
  try {
    return Response.json(await extractFromFile(file));
  } catch (err) {
    const message = err instanceof JdError ? err.message : "I couldn't read that file. Try pasting the description instead.";
    if (!(err instanceof JdError)) console.error("[job-description]", err);
    return Response.json({ error: message }, { status: 422 });
  }
}
