// ROUTES - every URL of the API starts with /api and is listed here.
//
//   /api/auth      sign up, log in, forgot password       (mostly public)
//   /api/account   name, password, Parent PIN             (login needed)
//   /api/children  child profiles + progress              (login needed)
//   /api/reading   Read-Along topics + speech check       (login needed)
//   /api/options   the choice lists for the forms         (public)

const express = require('express');
const config = require('../config');
const requireAuth = require('../middleware/auth');
const { getTopics, checkReading } = require('../controllers/readingController');
const { getOptions } = require('../controllers/optionsController');

const router = express.Router();

router.use('/auth', require('./authRoutes'));
router.use('/account', requireAuth, require('./accountRoutes'));
router.use('/children', requireAuth, require('./childRoutes'));
router.get('/reading/topics', requireAuth, getTopics);
// The recording arrives as a form; it is kept as raw bytes and passed on to the speech service.
const readForm = express.raw({ type: 'multipart/form-data', limit: `${config.speech.maxUploadMb}mb` });
router.post('/reading/check', requireAuth, readForm, checkReading);
router.get('/options', getOptions);

module.exports = router;
