const express = require('express');
const { authenticateToken } = require('../../middleware/auth');

const router = express.Router();

// All admin routes require a valid token
router.use(authenticateToken);

router.use(require('./companies'));
router.use(require('./clients'));
router.use(require('./sellers'));
router.use(require('./statistics'));

module.exports = router;
