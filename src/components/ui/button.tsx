import * as React from "react"
import { Slot } from "radix-ui"

import {
  buttonVariants as dsButtonVariants,
  iconButtonVariants,
} from "@/components/ds/interactive"
import { cn } from "@/lib/utils"

/* shadcn's Button, kept for the generated ui/ components that import it, but
   drawn by the design system's recipes (components/ds/interactive.ts), so it
   can't drift from every other control. New code uses ds/buttons. */

type Variant = "default" | "outline" | "secondary" | "ghost" | "destructive" | "link"
type Size = "default" | "xs" | "sm" | "lg" | "icon" | "icon-xs" | "icon-sm" | "icon-lg"

const VARIANT = {
  default: "primary",
  outline: "secondary",
  secondary: "secondary",
  ghost: "ghost",
  destructive: "secondary",
  link: "ghost",
} as const

const LABEL_SIZE = { default: "sm", xs: "xs", sm: "xs", lg: "md" } as const
const ICON_SIZE = { icon: "32", "icon-xs": "24", "icon-sm": "28", "icon-lg": "32" } as const

function buttonVariants({
  variant = "default",
  size = "default",
  className,
}: { variant?: Variant | null; size?: Size | null; className?: string } = {}) {
  const v = variant ?? "default"
  const s = size ?? "default"
  if (s in ICON_SIZE) {
    return cn(
      iconButtonVariants({
        tone: v === "default" ? "primary" : "quiet",
        size: ICON_SIZE[s as keyof typeof ICON_SIZE],
      }),
      className
    )
  }
  return cn(
    dsButtonVariants({ variant: VARIANT[v], size: LABEL_SIZE[s as keyof typeof LABEL_SIZE] }),
    v === "destructive" && "text-destructive",
    v === "link" && "underline-offset-4 on-hover:bg-transparent on-hover:underline",
    className
  )
}

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & {
  variant?: Variant | null
  size?: Size | null
  asChild?: boolean
}) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={buttonVariants({ variant, size, className })}
      {...props}
    />
  )
}

export { Button, buttonVariants }
