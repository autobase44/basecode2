const TIMEOUT_MS = 3000;

/** True only when the request certainly never reached the chat, so sending it again can't post it twice. */
function neverLeftTheMachine(error) {
  const code = error && error.cause && error.cause.code;
  return code === 'ECONNREFUSED' || code === 'ENOTFOUND' || code === 'EAI_AGAIN'
    || code === 'EHOSTUNREACH' || code === 'ENETUNREACH';
}

/**
 * A failure where the request may already have reached the chat. It is never sent again,
 * and callers must not treat it as "nothing was posted" either.
 */
function maybeDelivered(message) {
  const error = new Error(message);
  error.maybeDelivered = true;
  return error;
}

/**
 * Posts a line to the team chat once. Only a request that never reached the chat is sent
 * again: anything else may already be in the chat, so resending could post it twice.
 */
async function postOnce(text, tries = 2) {
  let answer;
  try {
    answer = await fetch(process.env.CHAT_WEBHOOK_URL, { method: 'POST', body: JSON.stringify({ text }), signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (error) {
    if (neverLeftTheMachine(error)) {
      if (tries > 1) return postOnce(text, tries - 1);
      throw error;
    }
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      throw maybeDelivered('The chat did not answer in time; the reminder was not sent again, so it can appear in the chat at most once.');
    }
    throw error;
  }
  if (!answer.ok) {
    throw maybeDelivered(`The chat answered ${answer.status}; the reminder was not sent again, so it can appear in the chat at most once.`);
  }
}

module.exports = { postOnce };
