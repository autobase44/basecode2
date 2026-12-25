# Dark mode for this app

The whole UI is one HTML page rendered from the `page` template string in `server.js`, styled by an
inline `<style>` block. There is no CSS build step, no framework and no client-side JavaScript, so a
dark mode has to fit in that same place.

## How it would work

1. **Move the colors into custom properties** on `:root`, keeping today's light values as the default:

   ```css
   :root {
     --bg: #f6f6f4;
     --fg: #1a1a1a;
     --muted: #5a5a5a;
   }
   body { background: var(--bg); color: var(--fg); }
   ```

2. **Follow the operating system** with a media query that only overrides the variables:

   ```css
   @media (prefers-color-scheme: dark) {
     :root { --bg: #121212; --fg: #f2f2f2; --muted: #a8a8a8; }
   }
   ```

   Everything that references `var(--bg)` / `var(--fg)` switches automatically, and the light
   theme stays byte-for-byte what it is today when the OS is in light mode.

3. **Optional manual toggle.** Because the page is served without a script bundle, the smallest
   workable version is a small inline script that sets `data-theme="dark"` on `<html>`, stores the
   choice in `localStorage`, and re-applies it on load; the dark rules then hang off
   `:root[data-theme="dark"]` in addition to the media query. Until that exists, the OS preference
   is the only switch and there is nothing to persist.

4. **Keep the header in sync.** Add `<meta name="theme-color">` for both schemes so the browser
   chrome matches the page background.

## Notes

- The only content is a heading and one paragraph, so the palette is the whole feature; contrast
  between `--fg` and `--bg` should stay at WCAG AA (4.5:1) or better in both themes.
- No images, borders or shadows need separate treatment today. Anything added later should use the
  variables rather than hard-coded hex values so it inherits the theme for free.
- No server change is needed beyond the template: the page is the same document in both themes, so
  `/health` and the response headers stay untouched.
