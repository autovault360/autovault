import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const buttonIconRingVariants = cva(
  "grid h-5 w-5 shrink-0 place-items-center rounded-md [&_svg]:size-3",
  {
    variants: {
      tone: {
        default: "bg-blue-500/20 text-blue-400",
        success: "bg-emerald-500/20 text-emerald-400",
        accent: "bg-purple-500/20 text-purple-400",
        danger: "bg-red-500/20 text-red-400",
        neutral: "bg-slate-700/80 text-slate-300",
        warning: "bg-amber-500/20 text-amber-400",
      },
    },
    defaultVariants: {
      tone: "default",
    },
  }
)

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-[4px] border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-primary/80",
        outline:
          "border-border bg-background hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80 aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground",
        destructive:
          "bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-8 gap-1.5 px-2.5 text-sm has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        action:
          "h-auto gap-2 rounded-lg px-2.5 py-1.5 text-[11.5px] font-medium has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5",
        xs:
          "h-6 gap-1 rounded-[4px] px-2 text-xs has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm:
          "h-7 gap-1 rounded-[4px] px-2.5 text-[11.5px] has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg:
          "h-9 gap-1.5 px-3 text-[11.5px] has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        icon:
          "size-8",
        "icon-xs":
          "size-6 rounded-[4px] [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-7 rounded-[4px]",
        "icon-lg":
          "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

const darkVariantClass: Record<string, string> = {
  default:
    "rounded-lg border border-slate-800 bg-[#0e1626] text-[11.5px] font-medium text-slate-300 shadow-none hover:border-slate-700 hover:bg-[#0e1626] hover:text-slate-200 active:translate-y-0",
  outline:
    "border-slate-600 bg-transparent text-slate-300 hover:bg-slate-800 hover:text-slate-100 aria-expanded:bg-slate-800 aria-expanded:text-slate-100",
  secondary:
    "bg-slate-700 text-slate-200 hover:bg-slate-600 aria-expanded:bg-slate-600 aria-expanded:text-slate-200",
  ghost:
    "text-slate-300 hover:bg-slate-800 hover:text-slate-100 aria-expanded:bg-slate-800 aria-expanded:text-slate-100",
  destructive:
    "bg-red-900/30 text-red-400 hover:bg-red-900/50 focus-visible:border-red-400/40 focus-visible:ring-red-400/20",
  link:
    "text-blue-400 hover:text-blue-300",
}

function ButtonIcon({
  className,
  tone = "default",
  children,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof buttonIconRingVariants>) {
  return (
    <span
      data-slot="button-icon"
      className={cn(buttonIconRingVariants({ tone }), className)}
      {...props}
    >
      {children}
    </span>
  )
}

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  theme = "dark",
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    theme?: "light" | "dark"
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(
        buttonVariants({ variant, size }),
        theme === "dark" && variant && darkVariantClass[variant],
        className,
      )}
      {...props}
    />
  )
}

export { Button, ButtonIcon, buttonIconRingVariants, buttonVariants }
