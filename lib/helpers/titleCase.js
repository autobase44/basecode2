/** Capitalize the first letter of every word, lowercasing the rest. */
function titleCase(text) {
  return String(text == null ? '' : text)
    .toLowerCase()
    .replace(/(^|\s)(\S)/g, (match, space, letter) => space + letter.toUpperCase());
}

module.exports = { titleCase };
