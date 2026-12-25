/** Remove HTML tags and collapse the leftover whitespace. */
function stripHtml(text) {
  return String(text == null ? '' : text)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

module.exports = { stripHtml };
