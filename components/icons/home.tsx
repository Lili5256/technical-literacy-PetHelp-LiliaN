import { Icon, type IconProps } from "./icon";

// Figma: Tab Bar → Tab/Home (Group 33). The door is the inner half of the design's masked 2px stroke, drawn as a 1px stroke.
export function HomeIcon(props: IconProps) {
  return (
    <Icon width={17.7893} height={19.2792} {...props}>
      <path
        d="M11.016 2.12162L16.4107 7.51676C16.9732 8.07936 17.2893 8.84238 17.2893 9.63798V15.7792C17.2893 17.4361 15.9461 18.7792 14.2893 18.7792H3.5C1.84315 18.7792 0.5 17.4361 0.5 15.7792V9.63798C0.5 8.84238 0.816032 8.07936 1.37858 7.51676L6.7732 2.12162C7.9448 0.949915 9.84445 0.949917 11.016 2.12162Z"
        stroke="currentColor"
      />
      <path
        d="M10.6038 18.7792V14.3603C10.6038 13.2945 9.73955 12.4303 8.67375 12.4303C7.60795 12.4303 6.74373 13.2945 6.74373 14.3603V18.7792"
        stroke="currentColor"
      />
    </Icon>
  );
}
