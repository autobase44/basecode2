const URL_ = process.env.CHAT_WEBHOOK_URL;

/** Posts a line to the team chat. Tries again when the chat doesn't answer in time. */
async function postOnce(text, tries = 2) {
  try {
    const answer = await fetch(URL_, { method: 'POST', body: JSON.stringify({ text }), signal: AbortSignal.timeout(3000) });
    if (!answer.ok) throw new Error(`The chat answered ${answer.status}`);
  } catch (error) {
    if (tries <= 1) throw error;
    await postOnce(text, tries - 1);
  }
}

module.exports = { postOnce };
