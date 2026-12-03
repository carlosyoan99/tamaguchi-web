import type { ReactNode } from 'react';

export type IconName =
  | 'food'
  | 'water'
  | 'energy'
  | 'hygiene'
  | 'heart'
  | 'health'
  | 'play'
  | 'pet'
  | 'moon'
  | 'coin'
  | 'brain'
  | 'numbers'
  | 'mystery'
  | 'close';

interface Props {
  name: IconName;
  size?: number;
  className?: string;
}

const PATHS: Record<IconName, ReactNode> = {
  food: (
    <>
      <path d="M4 11h16l-1.4 5.6a2 2 0 0 1-2 1.4H7.4a2 2 0 0 1-2-1.4L4 11Z" />
      <path d="M8 21h8" />
      <path d="M9 7c0-1 .8-1.6 1.8-1.6" />
      <path d="M14 7c0-1 .8-1.6 1.8-1.6" />
    </>
  ),
  water: <path d="M12 3s6 6.4 6 10a6 6 0 0 1-12 0c0-3.6 6-10 6-10Z" />,
  energy: <path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" />,
  hygiene: (
    <>
      <circle cx="9" cy="9" r="3" />
      <circle cx="15" cy="15" r="4" />
      <circle cx="17.5" cy="6.5" r="1.5" />
    </>
  ),
  heart: <path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9Z" />,
  health: (
    <>
      <path d="M12 4v16" />
      <path d="M4 12h16" />
    </>
  ),
  play: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M4 12h16" />
      <path d="M12 4c2.4 2.4 3.6 5.2 3.6 8S14.4 17.6 12 20" />
    </>
  ),
  pet: (
    <>
      <path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V11" />
      <path d="M11 11V4.5a1.5 1.5 0 0 1 3 0V11" />
      <path d="M14 11V6.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6h-.6a5 5 0 0 1-4-2.1l-2.7-4a1.6 1.6 0 0 1 2.6-1.8L8 14" />
    </>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />,
  coin: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v8" />
      <path d="M9.5 10.4c0-.9 1.1-1.4 2.5-1.4s2.5.5 2.5 1.4c0 1-1 1.4-2.5 1.6s-2.5.6-2.5 1.6 1.1 1.4 2.5 1.4 2.5-.5 2.5-1.4" />
    </>
  ),
  brain: (
    <>
      <path d="M9.5 4A3 3 0 0 0 6.5 7v.6A3 3 0 0 0 5 13.2V16a3 3 0 0 0 3 3h1a2 2 0 0 0 3-1.7V7a3 3 0 0 0-2.5-3Z" />
      <path d="M14.5 4A3 3 0 0 1 17.5 7v.6A3 3 0 0 1 19 13.2V16a3 3 0 0 1-3 3h-1a2 2 0 0 1-3-1.7V7a3 3 0 0 1 2.5-3Z" />
      <path d="M9 8.5h1.5M13.5 12H15M9 14.5h1.5" />
    </>
  ),
  numbers: (
    <>
      <path d="M6 4v16" />
      <path d="M18 4v16" />
      <path d="M4 9h16" />
      <path d="M4 15h16" />
    </>
  ),
  mystery: (
    <>
      <circle cx="12" cy="10" r="6" />
      <path d="M7 20h10" />
      <path d="M10 20l1-4M14 20l-1-4" />
    </>
  ),
  close: (
    <>
      <path d="M6 6l12 12" />
      <path d="M18 6 6 18" />
    </>
  ),
};

export function Icon({ name, size = 16, className }: Props) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
