// SPEECH SERVICE - asks the Python speech service (ml/speech_server) to check one recording.
//
// The app uploads a form (multipart/form-data) with:
//   audio     the recording (.m4a from the phone)
//   words     the sentence as a JSON list, exactly as the app shows it: ["The","cat","sat."]
//   language  "en"
// We pass that form on UNCHANGED (the Python service reads and checks it) and send back its answer:
//   { heard: "THE CAT SAT", words: [ { word: "The", label: "correct" }, ... ] }
// Labels: correct | wrong | skipped. Nothing is saved: the recording only passes through memory.
//
// When the speech service is not running or too slow, we answer 503 with
// { speechCheck: "unavailable" }, so the app can fall back to the "I said it" button.

const config = require('../config');
const HttpError = require('../utils/HttpError');

const UNAVAILABLE = { speechCheck: 'unavailable' };

// The Python service explains problems as { detail: "..." } (or a list for missing fields).
function messageFrom(answer) {
  if (answer && typeof answer.detail === 'string') return answer.detail;
  return 'Send the recording (audio) and the sentence (words).';
}

async function checkRecording(body, contentType) {
  let response;
  try {
    response = await fetch(`${config.speech.url}/check`, {
      method: 'POST',
      headers: { 'Content-Type': contentType },
      body,
      signal: AbortSignal.timeout(config.speech.timeoutMs),
    });
  } catch (error) {
    // Not running (connection refused) or no answer in time.
    throw new HttpError(503, 'The speech check is not available right now.', UNAVAILABLE);
  }

  const answer = await response.json().catch(() => null);

  if (response.ok && answer && Array.isArray(answer.words)) {
    return { heard: answer.heard || '', words: answer.words };
  }
  // The recording or the words were wrong (400 / 413 / 422): tell the app why.
  if (response.status >= 400 && response.status < 500) {
    throw new HttpError(response.status === 413 ? 413 : 400, messageFrom(answer));
  }
  // The service itself broke.
  console.error(`Speech service answered ${response.status}:`, answer);
  throw new HttpError(503, 'The speech check is not available right now.', UNAVAILABLE);
}

module.exports = { checkRecording };
