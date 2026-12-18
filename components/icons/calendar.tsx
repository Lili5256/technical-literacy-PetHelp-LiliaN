import { Icon, type IconProps } from "./icon";

// Figma: Tab Bar → Tab/Today. In the design the icon is built from rectangles; here the same shapes in one SVG
// (origin = the left edge of the frame 11.5 and the top of the rings 10.37).
export function CalendarIcon(props: IconProps) {
  const dots = [
    [3.4, 9.06],
    [7.37, 9.06],
    [11.33, 9.06],
    [3.4, 13.03],
    [7.37, 13.03],
    [11.33, 13.03],
  ];
  return (
    <Icon width={17} height={19.27} {...props}>
      <rect x="0.5" y="2.2" width="16" height="16.57" rx="2.5" stroke="currentColor" />
      <path d="M0.57 6.23H16.43" stroke="currentColor" strokeWidth="1.13" />
      {dots.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="2.27" height="2.27" rx="1" fill="currentColor" />
      ))}
      <rect x="3.4" y="0" width="1.7" height="4.53" rx="0.85" fill="currentColor" />
      <rect x="11.9" y="0" width="1.7" height="4.53" rx="0.85" fill="currentColor" />
    </Icon>
  );
}
