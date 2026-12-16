/** Branding values safe on the client (also set from the app layout on the server). */

export type DesignerBranding = {
  name: string;
  firstName: string;
  title: string;
  /** A photo from content. Null when the owner has not set one. */
  photo: string | null;
};

export const AVATAR_PATH =
  (process.env.NEXT_PUBLIC_AVATAR_PATH || process.env.AVATAR_PATH || "/avatar.svg").replace(/\/$/, "") || "/avatar.svg";

export function agentLabel(branding: DesignerBranding) {
  return `${branding.firstName}'s agent`;
}

export function chatWithAgentLabel(branding: DesignerBranding) {
  return `Chat with ${agentLabel(branding)}`;
}

export function messageAgentLabel(branding: DesignerBranding) {
  return `Message ${agentLabel(branding)}`;
}