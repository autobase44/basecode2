# Dark mode for this app

The app is a single HTML page rendered as a template string in `server.js`, with its
styles in one inline `<style>` block. There is no stylesheet file, no build step and no
CSS framework, so dark mode has to come from CSS the server already ships.

## What the page uses today

| Element | Current light value |
| --- | --- |
| Page background (`body`) | `#f6f6f4` |
| Text (`body`) | `#1a1a1a` |
| Font | `system-ui, sans-serif` |
| Layout | `display: grid; place-items: center` on a `min-height: 100vh` body |

Only two colors are hardcoded, and both live directly in the `body` rule. Everything
else (`h1`, `p`) inherits the text color, which keeps the change small.

## How dark mode would work

1. **Move the two colors into custom properties** on `:root`, keeping the current
   values as the defaults so the light page is pixel-identical:

   ```css
   :root {
     --bg: #f6f6f4;
     --fg: #1a1a1a;
   }
   body { background: var(--bg); color: var(--fg); }
   ```

2. **Override them for dark**, following the operating-system preference so the page
   adapts without any JavaScript:

   ```css
   @media (prefers-color-scheme: dark) {
     :root { --bg: #16161a; --fg: #ececec; }
   }
   ```

3. **Optionally add a manual switch.** Because the page is server-rendered and static,
   the cheapest version is a `data-theme` attribute on `<html>` plus a small inline
   script that reads `localStorage` and a toggle button. The CSS then keys off
   `:root[data-theme="dark"]` in addition to the media query, so a stored choice wins
   over the OS setting. If the page should stay script-free, stop at step 2.

4. **Keep the test marker intact.** `data-testid="e2e-marker"` on the `h1` is used by
   the end-to-end fixture tests; dark mode must not change the markup structure or that
   attribute.

## Things to watch

- `color-scheme: dark` on `:root` in the dark block so form controls and scrollbars
  follow the theme too.
- The page has no images or borders, so there is no other surface to restyle; if content
  grows later, give cards and borders their own variables rather than more hardcoded
  hex values.
- Contrast: the dark pair should keep text well above WCAG AA against its background.
