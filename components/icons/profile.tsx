import { Icon, type IconProps } from "./icon";

// Figma: Tab Bar → Tab/Profile (Group 2).
export function ProfileIcon(props: IconProps) {
  return (
    <Icon width={17.182} height={19.4997} {...props}>
      <circle cx="8.82869" cy="4.51248" r="4.01248" stroke="currentColor" />
      <path
        d="M8.59101 10.9247C14.0445 10.9247 16.0196 15.6554 16.6461 17.875C16.8119 18.4622 16.3559 18.9997 15.7457 18.9997H1.43636C0.82615 18.9997 0.370154 18.4622 0.535924 17.875C1.16246 15.6554 3.1375 10.9247 8.59101 10.9247Z"
        stroke="currentColor"
      />
    </Icon>
  );
}
