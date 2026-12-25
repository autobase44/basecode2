# Dark mode colors

Three colors for the dark theme described in `dark.md`, used as the
`prefers-color-scheme: dark` values of the page's CSS variables.

| Role | Variable | Hex | Contrast on background |
| --- | --- | --- | --- |
| Page background | `--bg` | `#121212` | — |
| Body text | `--fg` | `#e8e8e6` | ~15.4:1 (passes WCAG AAA) |
| Accent (links, focus ring) | `--accent` | `#7aa2f7` | ~7.1:1 on `#121212` (passes AA and AAA for large text) |

```css
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #121212;
    --fg: #e8e8e6;
    --accent: #7aa2f7;
  }
}
```

- `#121212` is a near-black grey rather than pure black, which avoids the harsh
  edge and smearing seen on OLED screens while staying clearly darker than the
  light theme's page background.
- `#e8e8e6` keeps a hint of the light theme's warm neutral so the two themes feel
  like the same app.
- `#7aa2f7` is the only saturated color in the page and is reserved for
  interactive elements, so it stays meaningful.
