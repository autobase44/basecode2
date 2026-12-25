/** The first letter of each word, uppercase: "Dana Smith" -> "DS". */
function initials(name) {
  return String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase())
    .join('');
}

module.exports = { initials };
