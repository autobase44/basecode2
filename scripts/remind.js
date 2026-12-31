const { postOnce } = require('../lib/chat');

const text = process.argv.slice(2).join(' ') || 'Please look at the task list.';
postOnce(text).then(() => console.log('Posted'), (error) => { console.error(error.message); process.exit(1); });
