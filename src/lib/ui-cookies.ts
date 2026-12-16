/* Cookies that remember the visitor's layout choices, read on the server so
   the first frame matches. A plain module: the server layout can't read a
   constant out of a "use client" file. */

/** The left rail: "collapsed" or "expanded". */
export const RAIL_COOKIE = "pf_rail";
/** The side chat beside pages other than Home: "open" (the default) or "closed". */
export const SIDE_CHAT_COOKIE = "pf_side_chat";
