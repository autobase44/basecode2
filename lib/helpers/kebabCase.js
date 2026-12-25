/** Join words with hyphens in lowercase, e.g. "Pay rentToday" becomes "pay-rent-today". */
function kebabCase(text) {
  return String(text == null ? '' : text)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim()
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((word) => word.toLowerCase())
    .join('-');
}

module.exports = { kebabCase };
