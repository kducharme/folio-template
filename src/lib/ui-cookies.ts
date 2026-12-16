/* Cookies that remember the visitor's layout choices, read on the server so
   the first frame matches. A plain module: the server layout can't read a
   constant out of a "use client" file. */

/** The left rail: "collapsed" or "expanded". */
export const RAIL_COOKIE = "pf_rail";
/** The side chat beside pages other than Home: "open" (the default) or "closed". */
export const SIDE_CHAT_COOKIE = "pf_side_chat";
/** Which side the agent sits on: "left" (the default) or "right". */
export const AGENT_SIDE_COOKIE = "pf_agent_side";
/** The same choice in localStorage, so a refresh keeps it even before the cookie is read. */
export const AGENT_SIDE_STORAGE = "pf_agent_side";

export type AgentSide = "left" | "right";

export function parseAgentSide(value: string | undefined | null): AgentSide {
  return value === "right" ? "right" : "left";
}
