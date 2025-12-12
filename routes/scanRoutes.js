// routes/scanRoutes.js
const express = require('express');
const router = express.Router();
const scanController = require('../controllers/scanController');

router.get('/', scanController.showHome);
router.post('/scan', scanController.handleScan);

module.exports = router;
