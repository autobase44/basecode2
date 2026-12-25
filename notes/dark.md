# Dark mode for this app

## What exists today

The whole UI is one HTML template string in `server.js` served for every request
except `/health`. Colors are hardcoded in a single inline `<style>` block:

- page background `#f6f6f4`
- text `#1a1a1a`

There is no build step, no CSS file, no dependencies and no client-side
JavaScript. The only markup contract the end-to-end tests rely on is
`data-testid="e2e-marker"` on the `<h1>`, so any styling change must leave that
element and its text ("Base Code E2E") untouched.

## Approach

### 1. Move the palette into CSS custom properties

Keep the single inline `<style>` block, but define the two values as variables on
`:root` instead of using them directly in `body`:

```css
:root {
  color-scheme: light dark;
  --bg: #f6f6f4;
  --fg: #1a1a1a;
}

body { background: var(--bg); color: var(--fg); }
```

`color-scheme: light dark` also makes form controls, scrollbars and the default
canvas match the active theme.

### 2. Follow the system preference

Add a media query that only redefines the variables, so no rule is duplicated:

```css
@media (prefers-color-scheme: dark) {
  :root { --bg: #121212; --fg: #e8e8e6; }
}
```

This is the minimum viable dark mode: it needs no JavaScript, works before
first paint (no flash), and keeps the page's structure identical.

### 3. Optional manual override

If a user-facing toggle is wanted later, it needs no framework:

- an attribute on the root element, e.g. `<html data-theme="dark">`
- selectors `:root[data-theme="dark"]` (and `[data-theme="light"]`) that set the
  same variables, taking precedence over the media query
- a tiny inline `<script>` that reads a saved preference from `localStorage` on
  load and flips the attribute on click

A stored theme preference is a UI setting, not visitor tracking, so it needs no
consent banner. The toggle should be a real `<button>` with an accessible name,
and the page must render correctly with JavaScript disabled (the media query
alone then applies).

### 4. Server side

Because the page is a template string built at request time, the server could
also serve `data-theme` from a cookie when it knows the preference. That is only
worth doing if the theme must be correct on the very first byte for
no-JavaScript clients; otherwise the client-side attribute is enough and
`server.js` stays a single static string.

## Verification

- `GET /` still returns the heading `Base Code E2E` with `data-testid="e2e-marker"`.
- `GET /health` still returns `{"status":"ok"}`.
- Toggle the OS/browser dark preference and confirm background and text switch
  together with readable contrast (target WCAG AA, 4.5:1 for body text).
- No flash of the wrong theme on load: variables are declared in the same inline
  `<style>` in `<head>`.
