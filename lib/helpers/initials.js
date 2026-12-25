/** The uppercase first letters of each word, e.g. "Dana Lee" becomes "DL". */
function initials(text) {
  return String(text == null ? '' : text)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase())
    .join('');
}

module.exports = { initials };
