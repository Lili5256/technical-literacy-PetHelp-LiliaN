import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
// shadcn/ui-style Button on Radix Slot (asChild). MIT, see THIRD_PARTY.md.
// Variants of the Figma UI-kit: default = Primary, secondary, secondary-strong, tertiary.
// Disabled (all variants) = UI-kit Disabled: muted background, secondary text.
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-button px-6 py-2 text-body transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:pointer-events-none disabled:bg-muted disabled:text-secondary",
  {
    variants: {
      variant: {
        default: "bg-primary text-on-primary hover:opacity-90",
        outline: "border border-line bg-surface text-ink hover:opacity-90",
        ghost: "text-ink hover:opacity-90",
        secondary: "bg-accent text-ink hover:opacity-90",
        "secondary-strong": "bg-accent-strong text-ink hover:opacity-90",
        tertiary: "bg-surface text-ink hover:opacity-90",
        destructive: "bg-danger text-on-primary hover:opacity-90",
      },
      size: { default: "min-h-11", sm: "min-h-9 px-4", lg: "min-h-12 px-6" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);
export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}
export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
