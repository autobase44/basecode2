const { postOnce } = require('../lib/chat');

const text = process.argv.slice(2).join(' ') || 'Please look at the task list.';
postOnce(text).then(
  () => console.log('Posted'),
  (error) => {
    console.error(error.message);
    // Exit 0 when the reminder may already be in the chat, so a re-run can't post it twice.
    process.exit(error.maybeDelivered ? 0 : 1);
  },
);
