/** Shorten text to at most `maxLength` characters, ending in an ellipsis when cut. */
function truncate(text, maxLength = 80) {
  const value = String(text ?? '');
  const limit = Math.max(1, Number(maxLength) || 1);
  if (value.length <= limit) return value;
  return `${value.slice(0, limit - 1).trimEnd()}\u2026`;
}

module.exports = { truncate };
