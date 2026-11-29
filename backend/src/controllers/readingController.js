// READING CONTROLLER - the Read-Along topics and levels.

const readingService = require('../services/readingService');
const speechService = require('../services/speechService');
const childService = require('../services/childService');
const HttpError = require('../utils/HttpError');

// GET /api/reading/topics            built-in topics
// GET /api/reading/topics?childId=12 built-in topics + the custom topics of child 12
async function getTopics(req, res) {
  let childId = null;
  if (req.query.childId !== undefined) {
    childId = await childService.findOwnChildId(req.user.id, req.query.childId);
    if (!childId) throw new HttpError(404, 'Child profile not found.');
  }
  const levels = await readingService.getLevels();
  const topics = await readingService.getTopics(childId);
  res.status(200).json({ levels, topics });
}

// POST /api/reading/check   (a form with audio + words + language, see services/speechService.js)
// -> { heard, words: [ { word, label } ] }   label = correct | wrong | skipped
async function checkReading(req, res) {
  const contentType = req.headers['content-type'] || '';
  if (!contentType.startsWith('multipart/form-data') || !Buffer.isBuffer(req.body) || req.body.length === 0) {
    throw new HttpError(400, 'Send the recording as a form (multipart/form-data) with audio and words.');
  }
  const result = await speechService.checkRecording(req.body, contentType);
  res.status(200).json(result);
}

module.exports = { getTopics, checkReading };
