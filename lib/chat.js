// Failures where the request never reached the chat, so sending it again cannot duplicate it.
const NOT_DELIVERED = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'EHOSTUNREACH', 'ENETUNREACH']);

/**
 * Posts a line to the team chat. Tries again only when the request never reached
 * the chat: once it did, a slow answer or an error answer may still mean the line
 * was posted, and sending it again would show the reminder twice.
 */
async function postOnce(text, tries = 2) {
  try {
    const answer = await fetch(process.env.CHAT_WEBHOOK_URL, { method: 'POST', body: JSON.stringify({ text }), signal: AbortSignal.timeout(3000) });
    if (!answer.ok) throw new Error(`The chat answered ${answer.status}`);
  } catch (error) {
    if (tries <= 1 || !NOT_DELIVERED.has(error?.cause?.code)) throw error;
    await postOnce(text, tries - 1);
  }
}

module.exports = { postOnce };
