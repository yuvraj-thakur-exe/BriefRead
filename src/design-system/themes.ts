export type ThemeId = 'atelier' | 'obsidian' | 'midnight' | 'forest';

export interface ThemePalette {
  id: ThemeId;
  name: string;
  tagline: string;
  mode: 'light' | 'dark';
  bg: string;
  surface: string;
  raised: string;
  sidebar: string;
  sidebarText: string;
  text: string;
  muted: string;
  border: string;
  borderStrong: string;
  accent: string;
  accentHover: string;
  accentInk: string;
  brass: string;
  success: string;
  warning: string;
  danger: string;
  glassBg: string;
  glassBorder: string;
}

export const THEME_STORAGE_KEY = 'briefread.studio.theme.v1';
export const DEFAULT_THEME_ID: ThemeId = 'atelier';

export const THEMES: Record<ThemeId, ThemePalette> = {
  atelier: {
    id: 'atelier',
    name: 'Atelier',
    tagline: 'Warm ivory editorial canvas with forest green & brass.',
    mode: 'light',
    bg: '#F5F2EA',
    surface: '#FAF9F5',
    raised: '#FFFFFF',
    sidebar: '#EFECE3',
    sidebarText: '#202320',
    text: '#202320',
    muted: '#666960',
    border: '#DFDCD2',
    borderStrong: '#CBC6B9',
    accent: '#344C40',
    accentHover: '#283B32',
    accentInk: '#FAF9F5',
    brass: '#A8895A',
    success: '#2E6A50',
    warning: '#9A722E',
    danger: '#A3473D',
    glassBg: 'rgba(250, 249, 245, 0.82)',
    glassBorder: 'rgba(32, 35, 32, 0.10)',
  },
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian',
    tagline: 'Deep charcoal workspace with warm ivory ink & copper.',
    mode: 'dark',
    bg: '#151615',
    surface: '#1D1F1D',
    raised: '#252825',
    sidebar: '#111211',
    sidebarText: '#F2EFE9',
    text: '#F2EFE9',
    muted: '#A3A098',
    border: '#2F322E',
    borderStrong: '#40453E',
    accent: '#C29568',
    accentHover: '#D0A579',
    accentInk: '#151615',
    brass: '#C29568',
    success: '#6BB590',
    warning: '#D4A95B',
    danger: '#DC7E73',
    glassBg: 'rgba(29, 31, 29, 0.80)',
    glassBorder: 'rgba(242, 239, 233, 0.12)',
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight',
    tagline: 'Deep navy & soft slate with muted teal precision.',
    mode: 'dark',
    bg: '#0E1521',
    surface: '#151F2E',
    raised: '#1C293B',
    sidebar: '#0B111B',
    sidebarText: '#E6ECF2',
    text: '#E6ECF2',
    muted: '#96A5B8',
    border: '#243247',
    borderStrong: '#344661',
    accent: '#5B9AA9',
    accentHover: '#6FAAB8',
    accentInk: '#0B111B',
    brass: '#9CB4C2',
    success: '#5EB5A2',
    warning: '#D4AF6A',
    danger: '#DC7E73',
    glassBg: 'rgba(21, 31, 46, 0.80)',
    glassBorder: 'rgba(230, 236, 242, 0.12)',
  },
  forest: {
    id: 'forest',
    name: 'Forest',
    tagline: 'Warm sage cream paired with a deep forest navigation rail.',
    mode: 'light',
    bg: '#EEF1EA',
    surface: '#F7F8F4',
    raised: '#FFFFFF',
    sidebar: '#1F3028',
    sidebarText: '#F0F3EE',
    text: '#1C241E',
    muted: '#525F56',
    border: '#CDD6CA',
    borderStrong: '#B5C2B1',
    accent: '#284538',
    accentHover: '#1D3329',
    accentInk: '#F7F8F4',
    brass: '#A8895A',
    success: '#286145',
    warning: '#9A722E',
    danger: '#A3473D',
    glassBg: 'rgba(247, 248, 244, 0.84)',
    glassBorder: 'rgba(28, 36, 30, 0.11)',
  },
};

export const THEME_LIST: readonly ThemePalette[] = [
  THEMES.atelier,
  THEMES.obsidian,
  THEMES.midnight,
  THEMES.forest,
];

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && value in THEMES;
}
