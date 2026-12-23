import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME_ID, THEME_LIST, THEMES, isThemeId } from '@/design-system/themes';
import { spacing, radii, breakpoints } from '@/design-system/tokens';
import { typography } from '@/design-system/typography';
import { motion } from '@/design-system/motion';

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const ch = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

function contrastRatio(hexA: string, hexB: string): number {
  const la = relativeLuminance(hexA);
  const lb = relativeLuminance(hexB);
  const [light, dark] = la > lb ? [la, lb] : [lb, la];
  return (light + 0.05) / (dark + 0.05);
}

describe('Atelier Design System (4 themes + tokens + WCAG contrast)', () => {
  it('defines Atelier as default and exactly four valid themes', () => {
    expect(DEFAULT_THEME_ID).toBe('atelier');
    expect(THEME_LIST.map((t) => t.id)).toEqual(['atelier', 'obsidian', 'midnight', 'forest']);
    expect(isThemeId('atelier')).toBe(true);
    expect(isThemeId('neon')).toBe(false);
  });

  it('meets WCAG AA (>= 4.5:1) contrast for primary text and accent buttons across all 4 themes', () => {
    for (const theme of THEME_LIST) {
      expect(contrastRatio(theme.text, theme.bg), `${theme.id} text/bg`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.muted, theme.bg), `${theme.id} muted/bg`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.accentInk, theme.accent), `${theme.id} accentInk/accent`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.sidebarText, theme.sidebar), `${theme.id} sidebarText/sidebar`).toBeGreaterThanOrEqual(4.5);
    }
    expect(THEMES.atelier.bg).toBe('#F5F2EA');
  });

  it('exports coherent spacing, radii, breakpoints, typography, and motion scales', () => {
    expect(spacing[4]).toBe('16px');
    expect(radii.card).toBe('12px');
    expect(breakpoints.mobileSm).toBe(360);
    expect(breakpoints.desktop).toBe(1440);
    expect(typography.fonts.display).toContain('DM Serif Display');
    expect(motion.durations.page).toBe(220);
  });

  it('includes all 6 design documentation files and CSS theme blocks', () => {
    for (const doc of [
      'DESIGN_AUDIT.md',
      'PAGE_INVENTORY.md',
      'INFORMATION_ARCHITECTURE.md',
      'DESIGN_DIRECTION.md',
      'THEME_SPECIFICATION.md',
      'ANIMATION_SPECIFICATION.md',
    ]) {
      expect(fs.existsSync(path.resolve('docs/design', doc)), doc).toBe(true);
    }
    const css = fs.readFileSync(path.resolve('studio-frontend/atelier-themes.css'), 'utf8');
    for (const id of ['atelier', 'obsidian', 'midnight', 'forest']) {
      expect(css).toContain(`data-theme="${id}"`);
    }
  });
});
