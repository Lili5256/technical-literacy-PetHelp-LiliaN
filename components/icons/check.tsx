import { Icon, type IconProps } from "./icon";

// Figma: Dose Card / Taken, «Status»: green circle with a white check. Colors are tokens (success, surface).
export function CheckIcon(props: IconProps) {
  return (
    <Icon width={24} height={24} {...props}>
      <circle cx="12" cy="12" r="12" className="fill-success" />
      <path
        d="M7 12.5L10.2 15.7L17 9"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-surface"
      />
    </Icon>
  );
}
