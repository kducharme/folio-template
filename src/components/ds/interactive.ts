import { cva, type VariantProps } from "class-variance-authority";

/* ── Interactive recipes ──────────────────────────────────────────────────────
   The one source of truth for how anything clickable looks and answers the
   pointer: buttons, icon buttons, tabs, chips, menu rows, nav rows, pressable
   surfaces and text links. Components in ds/buttons.tsx wrap these; anything
   that has to stay a bare element (a Next <Link>, a radix trigger, a span
   that only looks like a button) uses the class functions directly.

   State colors are tokens in app/globals.css ("Interactive states"):
     --ui-hover / --ui-pressed                 quiet controls on white or the page
     --ui-hover-on-gray / --ui-pressed-on-gray quiet controls on a gray ground
     --ui-raised-hover / --ui-raised-pressed   a lifted light control on gray
     --primary-hover / --primary-pressed       the near-black primary
     --ui-focus                                the focus ring
   `on-hover:` and `on-press:` (globals.css) are hover and active that skip
   disabled controls. Change a token or a recipe here and it applies
   everywhere.
   ─────────────────────────────────────────────────────────────────────────── */

/** Every control: the focus ring, the disabled look, and its glyphs. */
const CONTROL =
  "outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ui-focus disabled:opacity-40 aria-disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0";

/* ── Buttons: a label, maybe a glyph ──────────────────────────────────────── */
export const buttonVariants = cva(
  `${CONTROL} inline-flex max-w-full shrink-0 items-center justify-center gap-1.5 rounded-md font-semibold whitespace-nowrap`,
  {
    variants: {
      variant: {
        /** The one main action: the near-black primary. */
        primary: "bg-primary text-primary-foreground on-hover:bg-primary-hover on-press:bg-primary-pressed",
        /** Everything beside it: bordered, on a white ground. */
        secondary: "border-border bg-card text-foreground border on-hover:bg-ui-hover on-press:bg-ui-pressed",
        /** No ground until hovered. */
        ghost: "text-foreground on-hover:bg-ui-hover on-press:bg-ui-pressed",
        /** Ghost in muted ink, for row actions in tables. */
        quiet: "text-muted-foreground on-hover:bg-ui-hover on-hover:text-foreground on-press:bg-ui-pressed",
        /** A lifted light row on a gray ground. */
        raised:
          "bg-background text-foreground shadow-(--lift-shadow) on-hover:bg-ui-raised-hover on-press:bg-ui-raised-pressed",
      },
      size: {
        /** 28px: compact row actions. */
        xs: "h-7 px-2 text-[12px] leading-4 [&_svg:not([class*='size-'])]:size-3.5",
        /** 32px: the default everywhere (cards, forms, chips). */
        sm: "h-8 px-3 text-[13px] leading-[18px] [&_svg:not([class*='size-'])]:size-3.5",
        /** 36px. */
        md: "h-9 px-4 text-sm [&_svg:not([class*='size-'])]:size-4",
        /** 44px: a floating call to action on phones. */
        lg: "h-11 gap-2 px-4 text-sm [&_svg:not([class*='size-'])]:size-4",
      },
      /** A long label grows to two lines, left-aligned, instead of squeezing
       *  (a suggested question in the narrow side chat). */
      wrap: { true: "h-auto min-h-8 py-1.5 text-left whitespace-normal", false: "" },
    },
    defaultVariants: { variant: "primary", size: "sm", wrap: false },
  },
);
export type ButtonVariants = VariantProps<typeof buttonVariants>;

/* ── Icon buttons: a glyph alone ──────────────────────────────────────────── */
export const iconButtonVariants = cva(`${CONTROL} inline-flex shrink-0 items-center justify-center rounded-md`, {
  variants: {
    tone: {
      /** A bare glyph that gets a ground on hover (close, attach, steppers). */
      quiet: "text-muted-foreground on-hover:bg-ui-hover on-hover:text-foreground on-press:bg-ui-pressed",
      /** The same on a gray ground (a gray header, a muted chip). */
      "quiet-on-gray":
        "text-muted-foreground on-hover:bg-ui-hover-on-gray on-hover:text-foreground on-press:bg-ui-pressed-on-gray",
      /** Send. */
      primary: "bg-primary text-primary-foreground on-hover:bg-primary-hover on-press:bg-primary-pressed",
      /** Stop: ink on paper, inverted. */
      inverse: "bg-foreground text-background on-hover:bg-foreground/90 on-press:bg-foreground/80",
      /** Round and floating over content (scroll to latest). */
      floating:
        "bg-background text-foreground rounded-full border shadow-sm on-hover:bg-ui-hover on-press:bg-ui-pressed",
    },
    size: {
      "20": "size-5 [&_svg:not([class*='size-'])]:size-3",
      "24": "size-6 [&_svg:not([class*='size-'])]:size-3.5",
      "28": "size-7 [&_svg:not([class*='size-'])]:size-4",
      "32": "size-8 [&_svg:not([class*='size-'])]:size-4",
    },
  },
  defaultVariants: { tone: "quiet", size: "32" },
});
export type IconButtonVariants = VariantProps<typeof iconButtonVariants>;

/* ── Tabs ─────────────────────────────────────────────────────────────────── */
export const tabVariants = cva(
  `${CONTROL} inline-flex shrink-0 items-center whitespace-nowrap text-[13px] leading-5 focus-visible:ring-inset`,
  {
    variants: {
      /** underline: a project's views. pill: soft pills in a page's top bar. */
      look: {
        underline: "-mb-px h-9 gap-1.5 border-b-2 px-1",
        pill: "h-7 rounded-md px-2.5",
      },
      active: {
        true: "text-foreground font-semibold",
        false: "text-muted-foreground font-medium on-hover:text-foreground",
      },
    },
    compoundVariants: [
      { look: "underline", active: true, class: "border-foreground" },
      { look: "underline", active: false, class: "border-transparent on-hover:border-foreground/20" },
      { look: "pill", active: true, class: "bg-muted" },
      { look: "pill", active: false, class: "on-hover:bg-ui-hover/50" },
    ],
    defaultVariants: { look: "underline", active: false },
  },
);

/* ── Chips ────────────────────────────────────────────────────────────────── */
export const chipVariants = cva(`${CONTROL} inline-flex max-w-full min-w-0 items-center border font-medium`, {
  variants: {
    kind: {
      /** A suggested next question: the full label, wrapping if it must. */
      suggestion:
        "border-border bg-card text-foreground min-h-8 gap-1.5 rounded-md px-3 py-1.5 text-left text-[13px] leading-5 on-hover:bg-ui-hover on-press:bg-ui-pressed [&_svg]:size-3.5",
      /** An inline citation in prose: dark text, a muted quote glyph. */
      citation:
        "border-border bg-card text-foreground mx-0.5 gap-1 rounded-md px-1.5 py-px align-baseline text-[12px] leading-4 on-hover:bg-ui-hover on-press:bg-ui-pressed [&_svg]:size-3",
      /** A round filter or prompt chip. */
      pill: "border-border bg-background text-foreground shrink rounded-full whitespace-nowrap on-hover:bg-ui-hover on-hover:border-foreground/20 on-press:bg-ui-pressed",
    },
  },
  defaultVariants: { kind: "suggestion" },
});

/* ── Rows ─────────────────────────────────────────────────────────────────── */
/** A row in a popover or dropdown menu. */
export const menuItemClass = `${CONTROL} text-foreground on-hover:bg-ui-hover on-press:bg-ui-pressed flex h-8 w-full items-center justify-between gap-2 rounded-md px-2 text-left text-[13px] font-medium focus-visible:ring-inset`;

/** A row in the rail (the side nav, on its gray ground). The parts are also
 *  exported for shell/nav-styles.ts, which composes them by hand. */
export const navItemParts = {
  base: `${CONTROL} body-sm flex h-8 w-full shrink-0 items-center justify-start gap-2 overflow-hidden rounded-md px-2 text-left whitespace-nowrap on-press:scale-[0.98] on-press:transition-none [&>svg]:size-4`,
  active: "bg-sidebar-accent text-sidebar-accent-foreground",
  idle: "text-sidebar-foreground/75 on-hover:bg-ui-hover-on-gray on-hover:text-sidebar-accent-foreground on-press:bg-ui-pressed-on-gray",
};
export const navItemVariants = cva(navItemParts.base, {
  variants: { active: { true: navItemParts.active, false: navItemParts.idle } },
  defaultVariants: { active: false },
});

/** Something you press that's a whole surface: a card, the teased edge of a
 *  stacked card, a list row. */
export const pressableVariants = cva(`${CONTROL} text-left`, {
  variants: {
    surface: {
      card: "border-border bg-card rounded-md border on-hover:bg-ui-hover/50 on-press:bg-ui-hover",
      edge: "bg-card rounded-md border on-hover:bg-ui-hover on-press:bg-ui-pressed",
      row: "on-hover:bg-ui-pressed/30 on-press:bg-ui-pressed/50 focus-visible:ring-inset",
    },
  },
  defaultVariants: { surface: "card" },
});

/* ── Text links and toggles ───────────────────────────────────────────────── */
export const linkVariants = cva(`${CONTROL} rounded-sm`, {
  variants: {
    tone: {
      /** Back links, secondary text actions. */
      muted: "text-muted-foreground on-hover:text-foreground",
      /** Quiet disclosure toggles ("How I answered", "From 3 sources"). */
      label: "text-label-foreground on-hover:text-foreground",
      /** An accent link with weight ("See how my memory works"). */
      primary: "text-primary font-semibold underline-offset-2 on-hover:underline",
      /** A title that links: its own color, underlined on hover. */
      title: "underline-offset-2 on-hover:underline",
    },
  },
  defaultVariants: { tone: "muted" },
});
