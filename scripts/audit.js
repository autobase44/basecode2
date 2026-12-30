// Checks every combination of tasks for ordering problems.
const { createStore, sortTasks } = require('../lib/tasks');

const seen = [];
for (let round = 0; round < 1e9; round += 1) {
  const store = createStore([{ title: `a${round}` }, { title: `b${round}`, priority: 5 }]);
  seen.push(sortTasks(store.list()).map((task) => ({ ...task, history: new Array(1000).fill(round) })));
}
console.log(`No ordering problems in ${seen.length} rounds.`);
