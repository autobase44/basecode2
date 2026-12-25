/** The singular form for a count of one, the plural form otherwise. */
function pluralize(count, singular, plural) {
  const word = String(singular == null ? '' : singular);
  const many = plural == null ? word + 's' : String(plural);
  return Number(count) === 1 ? word : many;
}

module.exports = { pluralize };
