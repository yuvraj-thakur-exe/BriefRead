export const typography = {
  fonts: {
    display: 'var(--font-display, "DM Serif Display"), Georgia, "Iowan Old Style", "Palatino Linotype", serif',
    sans: 'var(--font-sans, "Inter"), -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    mono: 'var(--font-mono, "JetBrains Mono"), ui-monospace, SFMono-Regular, Menlo, monospace',
  },
  scale: {
    hero: { size: 'clamp(2.4rem, 4.4vw, 3.85rem)', lineHeight: '1.08', tracking: '-0.025em', weight: 400 },
    pageTitle: { size: 'clamp(1.65rem, 2.6vw, 2.15rem)', lineHeight: '1.16', tracking: '-0.02em', weight: 400 },
    sectionTitle: { size: '1.25rem', lineHeight: '1.28', tracking: '-0.015em', weight: 600 },
    body: { size: '0.9375rem', lineHeight: '1.6', tracking: '0', weight: 400 },
    ui: { size: '0.875rem', lineHeight: '1.48', tracking: '0', weight: 500 },
    meta: { size: '0.75rem', lineHeight: '1.4', tracking: '0.02em', weight: 500 },
  },
} as const;
