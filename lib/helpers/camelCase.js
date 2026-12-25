/** Join words into lower camel case, e.g. "pay rent today" becomes "payRentToday". */
function camelCase(text) {
  return String(text == null ? '' : text)
    .trim()
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((word, index) => {
      const lower = word.toLowerCase();
      return index === 0 ? lower : lower[0].toUpperCase() + lower.slice(1);
    })
    .join('');
}

module.exports = { camelCase };
