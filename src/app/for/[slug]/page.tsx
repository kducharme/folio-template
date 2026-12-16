import { redirect } from "next/navigation";

/* Personal links from before /i/ (/for/linear-k7qm) keep working until
   they're revoked: they open the same page at its new address. */

export const dynamic = "force-dynamic";

export default async function OldPersonalLink({ params, searchParams }: PageProps<"/for/[slug]">) {
  const { slug } = await params;
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams)) if (typeof v === "string") query.set(k, v);
  const qs = query.toString();
  redirect(`/i/${encodeURIComponent(slug)}${qs ? `?${qs}` : ""}`);
}
