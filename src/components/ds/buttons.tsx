import Link from "next/link";
import {
  forwardRef,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type ForwardedRef,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

import {
  buttonVariants,
  iconButtonVariants,
  linkVariants,
  type ButtonVariants,
  type IconButtonVariants,
} from "./interactive";

/* ── Buttons and every other control ──────────────────────────────────────────
   One system for anything clickable. The looks and states live in
   ds/interactive.ts (recipes) and app/globals.css (state tokens); these
   components are the easy way to use them. Which one for which job:

     Button        a labeled action. variant primary (the one main action),
                   secondary (bordered, beside it), ghost, quiet (row actions),
                   raised (a lifted light row on gray). sizes xs 28, sm 32
                   (default), md 36, lg 44. `wrap` lets a long label take two
                   lines. With `href` it renders a link (Next <Link> for site
                   paths).
     IconButton    a glyph alone, always with an aria-label. tone quiet (bare,
                   a ground on hover), quiet-on-gray, primary (send), inverse
                   (stop), floating (round, over content). sizes 20/24/28/32.
     TextLink      inline text that navigates: muted, label, primary, title.

   Recipes for things that must stay bare elements (a radix trigger with
   asChild, a Next <Link> styled as a tab, a span that only looks like a
   button): buttonVariants, iconButtonVariants, tabVariants (underline or
   pill), chipVariants (suggestion, citation, pill), menuItemClass,
   navItemVariants, pressableVariants (card, edge, row), linkVariants.

   Every one has hover, pressed, focus-visible and disabled states, and the
   pointer cursor comes from the base rule in globals.css. Change a token or
   a recipe once and it applies everywhere; don't restyle a control locally
   beyond layout (margins, width, position).
   ─────────────────────────────────────────────────────────────────────────── */

type CommonProps = {
  icon?: ReactNode;
  href?: string;
  className?: string;
  children?: ReactNode;
};

type NativeButtonProps = CommonProps & ButtonHTMLAttributes<HTMLButtonElement>;
type NativeAnchorProps = CommonProps & AnchorHTMLAttributes<HTMLAnchorElement>;
type ElementProps = NativeButtonProps | NativeAnchorProps;
type ControlRef = ForwardedRef<HTMLButtonElement & HTMLAnchorElement>;

function isAppPath(href: string) {
  return href.startsWith("/") && !href.startsWith("//");
}

function renderControl(classes: string, { icon, href, children, className, ...props }: ElementProps, ref: ControlRef) {
  const merged = cn(classes, className);
  if (href !== undefined) {
    const anchorProps = props as AnchorHTMLAttributes<HTMLAnchorElement>;
    if (isAppPath(href) && !anchorProps.target) {
      return (
        <Link ref={ref} data-slot="button" className={merged} href={href} {...anchorProps}>
          {icon}
          {children}
        </Link>
      );
    }
    return (
      <a ref={ref} data-slot="button" className={merged} href={href} {...anchorProps}>
        {icon}
        {children}
      </a>
    );
  }
  const { type, ...rest } = props as ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button ref={ref} data-slot="button" className={merged} type={type ?? "button"} {...rest}>
      {icon}
      {children}
    </button>
  );
}

export type ButtonProps = ElementProps & ButtonVariants;

export const Button = forwardRef<HTMLButtonElement & HTMLAnchorElement, ButtonProps>(function Button(
  { variant, size, wrap, ...props },
  ref,
) {
  return renderControl(buttonVariants({ variant, size, wrap }), props, ref);
});

export type IconButtonProps = ElementProps & IconButtonVariants & { "aria-label": string };

export const IconButton = forwardRef<HTMLButtonElement & HTMLAnchorElement, IconButtonProps>(function IconButton(
  { tone, size, ...props },
  ref,
) {
  return renderControl(iconButtonVariants({ tone, size }), props, ref);
});

export function TextLink({
  tone,
  href,
  className,
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; tone?: "muted" | "label" | "primary" | "title" }) {
  const classes = cn(linkVariants({ tone }), className);
  if (isAppPath(href) && !props.target) {
    return (
      <Link href={href} className={classes} {...props}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} className={classes} {...props}>
      {children}
    </a>
  );
}

export { buttonVariants, iconButtonVariants, linkVariants };
export {
  chipVariants,
  menuItemClass,
  navItemVariants,
  pressableVariants,
  tabVariants,
} from "./interactive";
