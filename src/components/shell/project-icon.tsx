"use client";

import {
  Briefcase,
  ChartLineUp,
  Database,
  FolderSimple,
  Receipt,
  Robot,
  ShieldCheck,
  UsersThree,
  type Icon,
} from "@phosphor-icons/react";

/* The icons a project's frontmatter may name (`icon:`). A short list on
   purpose: the nav reads as one set, and an unknown name falls back to a
   folder rather than breaking. */
const ICONS: Record<string, Icon> = {
  Briefcase,
  ChartLineUp,
  Database,
  Receipt,
  Robot,
  ShieldCheck,
  UsersThree,
};

export function ProjectIcon({ name, className }: { name?: string; className?: string }) {
  const Glyph = (name && ICONS[name]) || FolderSimple;
  return <Glyph className={className} />;
}
