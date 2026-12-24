export const spacing = {
  0: '0px',
  1: '4px',
  2: '8px',
  3: '12px',
  4: '16px',
  5: '20px',
  6: '24px',
  8: '32px',
  10: '40px',
  12: '48px',
  16: '64px',
} as const;

export const radii = {
  control: '8px',
  button: '8px',
  pill: '999px',
  card: '12px',
  panel: '16px',
  modal: '16px',
  editor: '10px',
} as const;

export const shadows = {
  none: 'none',
  subtle: '0 1px 2px rgba(32, 35, 32, 0.05), 0 4px 12px rgba(32, 35, 32, 0.04)',
  elevated: '0 12px 32px -12px rgba(15, 20, 16, 0.16), 0 2px 6px rgba(15, 20, 16, 0.06)',
  glass: '0 18px 48px -16px rgba(15, 20, 16, 0.22)',
} as const;

export const breakpoints = {
  mobileSm: 360,
  mobile: 390,
  mobileLg: 430,
  tablet: 768,
  tabletLg: 1024,
  laptop: 1280,
  desktop: 1440,
} as const;
