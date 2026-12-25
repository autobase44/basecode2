// Due dates are plain YYYY-MM-DD strings, so they compare correctly as text.

/** Today in the server's time zone (set TZ to change it). */
function todayISO(now = new Date()) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** True only for real calendar days: 2026-02-30 is refused. */
function isDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

/** A task due today is not overdue yet, and a done task never is. */
function isOverdue(task, today = todayISO()) {
  return !task.done && Boolean(task.due) && task.due < today;
}

module.exports = { isDate, isOverdue, todayISO };
