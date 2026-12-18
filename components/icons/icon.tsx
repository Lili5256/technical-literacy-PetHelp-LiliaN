import type { ReactNode } from "react";

export interface IconProps {
  className?: string;
  /** Accessible name. Without it the icon is decorative (aria-hidden). */
  title?: string;
}

// Shared SVG wrapper for the icons of the Figma design: viewBox and size as in the design, color from currentColor.
export function Icon({
  width,
  height,
  className,
  title,
  children,
}: IconProps & { width: number; height: number; children: ReactNode }) {
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true, focusable: "false" })}
    >
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
}
