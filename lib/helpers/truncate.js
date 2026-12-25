/** Shorten text to at most `max` characters, ending with `suffix` when cut. */
function truncate(text, max = 80, suffix = '\u2026') {
  const value = String(text == null ? '' : text);
  if (value.length <= max) return value;
  return value.slice(0, Math.max(0, max - suffix.length)) + suffix;
}

module.exports = { truncate };
