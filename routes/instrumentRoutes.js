const express = require('express');
const router = express.Router();
const instrumentController = require('../controllers/instrumentController');
const { verifyToken, isAdmin } = require('../middleware/authMiddleware');

router.get('/', verifyToken, instrumentController.getAllInstruments);
router.post('/', verifyToken, isAdmin, instrumentController.createInstrument);
router.put('/:id', verifyToken, isAdmin, instrumentController.updateInstrument);
router.delete('/:id', verifyToken, isAdmin, instrumentController.deleteInstrument);

module.exports = router;