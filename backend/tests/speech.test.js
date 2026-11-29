// SPEECH CHECK TESTS - POST /api/reading/check
//
// Normal run (npm test): a FAKE speech service is started inside this test, so the Python
// service does not need to run. It checks the login, the forwarding and the error answers.
//
// Real run, with the Windows computer voice and the real Python service (ml/speech_server):
//   1. start the service:   ml\speech_server\.venv\Scripts\python.exe ml\speech_server\server.py
//   2. in backend:          $env:SPEECH_E2E=1; npx jest speech; Remove-Item Env:SPEECH_E2E

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const config = require('../src/config');
const { api, auth, createParent } = require('./helpers');

const SENTENCE = ['The', 'cat', 'sat', 'on', 'the', 'mat.'];
const FAKE_AUDIO = Buffer.from('pretend this is an m4a recording');
const realUrl = config.speech.url;

// A tiny pretend speech service. It remembers the last request and answers with `reply`.
let fake;
let lastRequest;
let reply;
beforeAll(async () => {
  fake = http.createServer((req, res) => {
    const parts = [];
    req.on('data', (part) => parts.push(part));
    req.on('end', () => {
      lastRequest = { url: req.url, contentType: req.headers['content-type'], body: Buffer.concat(parts) };
      res.writeHead(reply.status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(reply.body));
    });
  });
  await new Promise((done) => fake.listen(0, '127.0.0.1', done));
});
afterAll(async () => {
  config.speech.url = realUrl;
  await new Promise((done) => fake.close(done));
});
beforeEach(() => {
  config.speech.url = `http://127.0.0.1:${fake.address().port}`;
  lastRequest = null;
  reply = {
    status: 200,
    body: { heard: 'THE CAT SAT ON THE MAT', words: SENTENCE.map((word) => ({ word, label: 'correct' })), seconds: 0.2 },
  };
});

// Sends a recording the way the app will (a form with audio + words + language).
function sendRecording(token, { audio = FAKE_AUDIO, words = SENTENCE } = {}) {
  return api()
    .post('/api/reading/check')
    .set(auth(token))
    .attach('audio', audio, { filename: 'reading.m4a', contentType: 'audio/mp4' })
    .field('words', JSON.stringify(words))
    .field('language', 'en');
}

describe('POST /api/reading/check', () => {
  test('needs a login (401), and nothing reaches the speech service', async () => {
    const res = await api().post('/api/reading/check').attach('audio', FAKE_AUDIO, 'reading.m4a');
    expect(res.status).toBe(401);
    expect(lastRequest).toBeNull();
  });

  test('passes the form on unchanged and answers with the word labels', async () => {
    const parent = await createParent();
    const res = await sendRecording(parent.token);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ heard: reply.body.heard, words: reply.body.words });

    expect(lastRequest.url).toBe('/check');
    expect(lastRequest.contentType).toMatch(/^multipart\/form-data; boundary=/);
    const sent = lastRequest.body.toString('latin1');
    expect(sent).toContain('pretend this is an m4a recording');
    expect(sent).toContain(JSON.stringify(SENTENCE));
    expect(sent).toContain('name="language"');
  });

  test('a body that is not a form gives 400', async () => {
    const parent = await createParent();
    const res = await api().post('/api/reading/check').set(auth(parent.token)).send({ words: SENTENCE });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/form/);
    expect(lastRequest).toBeNull();
  });

  test('a problem the speech service finds is passed on as 400 with its message', async () => {
    const parent = await createParent();
    reply = { status: 400, body: { detail: 'This is not an audio file.' } };
    const res = await sendRecording(parent.token);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'This is not an audio file.' });
  });

  test('a recording that is too big gives 413 and never reaches the service', async () => {
    const parent = await createParent();
    const big = Buffer.alloc((config.speech.maxUploadMb + 1) * 1024 * 1024, 1);
    const res = await sendRecording(parent.token, { audio: big });
    expect(res.status).toBe(413);
    expect(lastRequest).toBeNull();
  });

  test('when the speech service is not running: 503 + speechCheck "unavailable"', async () => {
    const parent = await createParent();
    config.speech.url = 'http://127.0.0.1:1'; // nothing listens on port 1
    const res = await sendRecording(parent.token);
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ error: 'The speech check is not available right now.', speechCheck: 'unavailable' });
  });

  test('when the speech service breaks (500): also 503 + "unavailable"', async () => {
    const parent = await createParent();
    reply = { status: 500, body: { detail: 'Internal Server Error' } };
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await sendRecording(parent.token);
    spy.mockRestore();
    expect(res.status).toBe(503);
    expect(res.body.speechCheck).toBe('unavailable');
  });
});

// ----- Real run: the Windows computer voice -> backend -> the real Python service -----
const realRun = process.env.SPEECH_E2E === '1' && process.platform === 'win32' ? describe : describe.skip;

// Says a sentence with the Windows voice into a temporary WAV and returns its bytes.
function computerVoice(sentence) {
  const file = path.join(os.tmpdir(), `kidbuddy-speech-${process.pid}-${Date.now()}.wav`);
  const script = `Add-Type -AssemblyName System.Speech;
    $v = New-Object System.Speech.Synthesis.SpeechSynthesizer; $v.Rate = -2;
    $v.SetOutputToWaveFile('${file}'); $v.Speak('${sentence}'); $v.Dispose()`;
  execFileSync('powershell', ['-NoProfile', '-Command', script]);
  const data = fs.readFileSync(file);
  fs.unlinkSync(file);
  return data;
}

realRun('POST /api/reading/check with the REAL speech service', () => {
  beforeEach(() => {
    config.speech.url = realUrl;
  });

  test.each([
    ['The cat sat on the mat.', SENTENCE, ['correct', 'correct', 'correct', 'correct', 'correct', 'correct']],
    ['The cat on the mat.', SENTENCE, ['correct', 'correct', 'skipped', 'correct', 'correct', 'correct']],
    ['I see a red bed.', ['I', 'see', 'a', 'red', 'bird.'], ['correct', 'correct', 'correct', 'correct', 'wrong']],
  ])('said "%s"', async (said, shown, labels) => {
    const parent = await createParent();
    const res = await api()
      .post('/api/reading/check')
      .set(auth(parent.token))
      .attach('audio', computerVoice(said), { filename: 'reading.wav', contentType: 'audio/wav' })
      .field('words', JSON.stringify(shown))
      .field('language', 'en');
    expect(res.status).toBe(200);
    expect(res.body.words.map((w) => w.word)).toEqual(shown);
    expect(res.body.words.map((w) => w.label)).toEqual(labels);
  });
});
