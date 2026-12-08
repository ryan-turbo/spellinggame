import * as React from "react"
import { cn } from "../../lib/utils"

const buttonVariants = {
  default: "bg-primary text-white border border-primary hover:bg-primary-dark",
  secondary: "bg-surface text-text border border-border hover:bg-surface-hover",
  ghost: "bg-transparent hover:bg-surface-hover text-text-soft",
  outline: "border border-border bg-transparent hover:bg-surface-hover text-text-soft",
  destructive: "bg-danger-bg text-danger border border-border",
  gold: "bg-accent-bg text-accent border border-border",
  coral: "bg-surface text-text-soft border border-border hover:bg-surface-hover",
  primaryLight: "bg-primary-light text-primary border border-transparent hover:border-primary",
}
const buttonSizes = {
  default: "px-4 py-3 text-sm min-h-11",
  sm: "px-3 py-2 text-sm min-h-10",
  lg: "px-6 py-4 text-base min-h-12",
  icon: "p-3 min-w-11 min-h-11",
}

const Button = React.forwardRef(({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}, ref) => {
  const Comp = asChild ? "span" : "button"
  return (
    <Comp
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-[10px] font-medium cursor-pointer transition-colors duration-150 leading-[1.4] active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-inherit",
        buttonVariants[variant],
        buttonSizes[size],
        className
      )}
      ref={ref}
      {...props}
    />
  )
})
Button.displayName = "Button"

export { Button, buttonVariants }
