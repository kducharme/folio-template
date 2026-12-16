import type { Metadata } from "next";
import Link from "next/link";

import { getProjects } from "@/lib/content";
import { parseInviteDraft } from "@/lib/invite-link";

import { InviteForm } from "./invite-form";

export const metadata: Metadata = { title: "New invite" };

export default async function NewInvitePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const projects = getProjects().map((project) => ({ slug: project.slug, title: project.title }));
  const draft = parseInviteDraft(params, new Set(projects.map((project) => project.slug)));
  return (
    <main className="min-h-dvh">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-12">
        <Link href="/admin" className="kit-small text-muted-foreground hover:text-foreground w-fit">
          Back to admin
        </Link>
        <header className="flex flex-col gap-2">
          <h1 className="kit-display">New invite</h1>
          <p className="kit-p text-muted-foreground">
            A personal link for one person. If your coding agent researched a company, it should have sent you here with the fields already filled in.
            Check them, fill anything blank, then create the invite.
          </p>
        </header>
        <InviteForm draft={draft} projects={projects} />
      </div>
    </main>
  );
}
