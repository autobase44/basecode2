# Dark mode colors

Three colors cover the whole page (see `notes/dark.md` for how they plug into the CSS variables).

| Role | Variable | Hex | Contrast on `--bg` |
| --- | --- | --- | --- |
| Background | `--bg` | `#121212` | — |
| Text | `--fg` | `#f2f2f2` | 16.7:1 |
| Muted text | `--muted` | `#a8a8a8` | 7.9:1 |

`#121212` is a near-black that avoids the hard edge of pure `#000`, `#f2f2f2` keeps the heading and
paragraph comfortably readable (well above WCAG AA's 4.5:1), and `#a8a8a8` is reserved for secondary
copy such as the fixture description line.
