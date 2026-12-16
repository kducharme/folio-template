import "server-only";

import { getAbout } from "@/lib/content";
import { ownerMarkSrc } from "@/lib/magic-link";
import { AVATAR_PATH, type DesignerBranding } from "@/lib/designer-public";

export { AVATAR_PATH };

export function firstNameOf(fullName: string) {
  return fullName.trim().split(/\s+/)[0] || fullName.trim() || "there";
}

export function designerBranding(): DesignerBranding {
  const about = getAbout();
  return { name: about.name, firstName: firstNameOf(about.name), title: about.title, photo: ownerMarkSrc(about.photo) };
}

export function whyInboxTitle(company: string | null | undefined, customTitle?: string | null) {
  if (customTitle) return customTitle;
  const { firstName } = designerBranding();
  return company ? `Why ${firstName}, for ${company}` : `Why ${firstName}`;
}

export function reachOutInboxTitle() {
  const { firstName } = designerBranding();
  return `Reach out to ${firstName}`;
}

export function realDesignerPhrase() {
  const { firstName } = designerBranding();
  return `the real ${firstName}`;
}