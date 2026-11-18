const express = require('express');
const { authenticateToken, onlyBroker } = require('../../middleware/auth');

const router = express.Router();

// All admin routes require a valid broker token
router.use(authenticateToken, onlyBroker);

router.use(require('./companies'));
router.use(require('./clients'));
router.use(require('./sellers'));
router.use(require('./statistics'));

module.exports = router;
