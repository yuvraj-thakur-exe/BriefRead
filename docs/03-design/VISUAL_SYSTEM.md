# Visual System Proposal

This is a proposed starting point, not an existing brand identity supplied by the PDFs. Adjust only after checking any competition branding constraints.

## Direction

- Editorial, technical, and calm; strong typography and clear hierarchy.
- Neutral light canvas with deep ink text and one blue primary accent.
- Amber for unresolved items; green/teal for verified evidence; red reserved for errors.
- Thin borders, restrained shadows, consistent 8px spacing rhythm.
- Avoid neon gradients, glowing AI orbs, excessive glassmorphism, and decorative animation that competes with the content.

## Starter tokens

```css
:root {
  --color-canvas: #f6f7f9;
  --color-surface: #ffffff;
  --color-ink: #172033;
  --color-muted: #647084;
  --color-border: #dce2ea;
  --color-primary: #315bd6;
  --color-primary-strong: #2448b4;
  --color-confirmed: #16745b;
  --color-unclear: #9a5b08;
  --color-danger: #b42318;
  --radius-card: 14px;
  --radius-control: 9px;
  --shadow-card: 0 8px 28px rgb(20 32 54 / 6%);
}
```

Check all actual contrast ratios in the implementation before calling this accessible.

## Typography

Use one high-legibility UI sans family and one optional mono for evidence / IDs. Prefer local/system fallbacks if font download adds avoidable complexity. Use a restrained scale: 12 / 14 / 16 / 20 / 24 / 32px. Long source text should remain comfortable to read.

## Motion

- Small 120-180ms transitions for state changes and focus.
- Reduced motion disables nonessential movement.
- Do not animate status badges repeatedly or use fake progress.
- Keep scroll positions stable during edits.
