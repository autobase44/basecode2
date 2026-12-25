/** Capitalize the first letter of every word: "pay the rent" -> "Pay The Rent". */
function titleCase(text) {
  return String(text ?? '').replace(/\S+/g, (word) => word[0].toUpperCase() + word.slice(1).toLowerCase());
}

module.exports = { titleCase };
