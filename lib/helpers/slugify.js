/** A lowercase, hyphen-separated slug for URLs. */
function slugify(text) {
  return String(text == null ? '' : text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

module.exports = { slugify };
