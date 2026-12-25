/** Reverse the order of the words, keeping each word intact. */
function reverseWords(text) {
  return String(text == null ? '' : text)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .reverse()
    .join(' ');
}

module.exports = { reverseWords };
