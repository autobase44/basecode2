# High contrast mode for this app

This app is a single static page rendered from the `page` template string in `server.js`.
There is no CSS file, no framework and no theme layer — the only styling is one inline
`<style>` block that sets the page background (`#f6f6f4`) and text colour (`#1a1a1a`).
So a high contrast mode is a styling change in that one block, not a new feature area.

"High contrast" here means: maximum-luminance text on a solid background, no subtle greys,
a visible focus indicator, and compatibility with the operating system's own contrast modes.

## How it would work

1. **Tokenise the colours.** Move the hard-coded values out of the `body` rule into CSS
   custom properties on `:root`, so a mode is a set of values rather than a second stylesheet:

   ```css
   :root { --bg: #f6f6f4; --fg: #1a1a1a; --accent: #0b4fbe; }
   body { background: var(--bg); color: var(--fg); }
   ```

2. **Follow the OS preference automatically.** `prefers-contrast: more` is the standard signal
   for "the user asked their system for more contrast". Overriding the same properties inside
   it gives those visitors the high contrast palette with no JavaScript and no stored choice:

   ```css
   @media (prefers-contrast: more) {
     :root { --bg: #000000; --fg: #ffffff; --accent: #ffff00; }
   }
   ```

3. **Explicit override (optional toggle).** Because a manual choice must beat the OS setting,
   write it as an attribute on the root element and let both selectors exist:

   ```css
   :root[data-contrast="high"] { --bg: #000000; --fg: #ffffff; --accent: #ffff00; }
   :root[data-contrast="normal"] { --bg: #f6f6f4; --fg: #1a1a1a; --accent: #0b4fbe; }
   ```

   A small button sets `document.documentElement.dataset.contrast = 'high' | 'normal'` and
   stores the value in `localStorage`; a three-line inline script in `<head>` re-applies it
   before first paint so there is no flash of the other theme. With no stored value, nothing
   is set and step 2 decides.

4. **Respect forced colours.** Windows High Contrast Mode and Firefox's "override colours"
   ignore author colours entirely and expose `forced-colors: active`. The page should not
   fight that: use system colours in that mode so the OS palette applies, and keep any
   border or focus ring drawn with `currentColor` / `CanvasText` so it stays visible:

   ```css
   @media (forced-colors: active) {
     :root { --bg: Canvas; --fg: CanvasText; --accent: LinkText; }
     :focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
   }
   ```

5. **Do not encode meaning in colour alone.** The page currently has one heading and one
   paragraph, so this is mostly future-proofing: anything that becomes "state" later needs a
   border, weight or icon in addition to a colour change.

6. **No server change.** Every request gets the same HTML and `/health` is untouched, so
   `server.js` keeps serving the same page; only the template's style block grows. If the
   preference should persist without JavaScript, the same value can be read from a cookie and
   the attribute written into the `<html>` tag server-side.

## Things to keep intact

- The `<h1 data-testid="e2e-marker">Base Code E2E</h1>` marker and the page text stay as they
  are — the end-to-end tests look for them, and colours are not asserted.
- Text keeps at least 7:1 contrast against its background in high contrast mode (WCAG AAA),
  and no less than today's ratio in normal mode (see `notes/contrast-colors.md`).
- The centred layout (`display: grid; place-items: center`) is theme-independent and does not
  change; high contrast must not shrink, hide or reflow the content.
- No extra runtime dependency: plain CSS custom properties, `prefers-contrast` and
  `forced-colors` are supported by every browser the fixture targets, and each degrades to the
  normal palette where it is not.
