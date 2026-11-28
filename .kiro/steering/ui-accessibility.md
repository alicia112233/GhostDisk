---
inclusion: fileMatch
fileMatchPattern: ["src/components/**", "src/views/**", "src/index.css"]
---

# UI, design system and accessibility

## Design language: "retro storage, modern polish"
- Colours (Tailwind theme tokens in `src/index.css`): `void` background, `crypt`/`tomb` panels, `bone` text,
  `fog` secondary text, `phosphor` (#39ff88) = verified data, `ecto` (#b48cff) = resurrected or ghost data,
  `amber` = warning, `blood` = rejected or destructive.
- Type: `font-pixel` (VT323) for headings, numbers and terminal output only. Body copy uses the system sans font for readability.
- Shapes: pixel-art floppies (`PixelFloppy`), translucent capsules (`.capsule`), CRT scanlines (`.crt`).
- Motion: use `motion/react`. Animations explain state changes (sector read, sector rebuilt). No idle decoration on data screens.

## Accessibility (WCAG 2.2 AA)
- All interactive elements are real `<button>`, `<a>`, `<input>` elements with accessible names.
- Use `aria-live="polite"` for scan progress and resurrection output; `role="alert"` for errors.
- Toggle groups use `role="radiogroup"`/`role="radio"` with `aria-checked`, tabs use `role="tab"` with `aria-selected`.
- Keep `:focus-visible` outlines. Text contrast at least 4.5:1 on `void`.
- Respect `prefers-reduced-motion` (global rule in `index.css`; the boot screen skips itself).
- The boot screen is skippable with any key, click or tap, and only runs once per session.
- Touch targets at least 40px on mobile. Test both Playwright projects (`desktop`, `mobile`): no horizontal overflow.

## Printing
- Only `.print-sheet` prints. Sheets are A4 portrait with a 2-module QR quiet zone and dashed tear lines.
