/** How many whitespace-separated words the text holds. */
function wordCount(text) {
  const value = String(text == null ? '' : text).trim();
  return value ? value.split(/\s+/).length : 0;
}

module.exports = { wordCount };
