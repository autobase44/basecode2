# High contrast palette

Three colours, matching the custom properties described in `notes/contrast.md`
(`--bg`, `--fg`, `--accent`). Ratios are WCAG 2.1 contrast against the background.

| Token     | Hex       | Role                          | Contrast on `--bg` |
| --------- | --------- | ----------------------------- | ------------------ |
| `--bg`    | `#000000` | Page background               | —                  |
| `--fg`    | `#ffffff` | Body text and heading         | 21:1               |
| `--accent`| `#ffff00` | Focus ring and any link/state | 19.6:1             |

Both foregrounds clear the 7:1 AAA threshold with a wide margin, so the mode stays legible
on low-quality displays and in bright ambient light. The accent is reserved for focus and
interactive state, never for body text, and is always paired with a visible outline so the
meaning is not carried by colour alone.

In normal mode the page keeps its current `#f6f6f4` background and `#1a1a1a` text; the
palette above applies only under `prefers-contrast: more`, `forced-colors: active`, or an
explicit `data-contrast="high"` on the root element.
