const express = require('express');
const router = express.Router();
const studioController = require('../controllers/studioController');
const { verifyToken, isAdmin } = require('../middleware/authMiddleware');

router.get('/', verifyToken, studioController.getAllStudios);
router.post('/', verifyToken, isAdmin, studioController.createStudio);
router.put('/:id', verifyToken, isAdmin, studioController.updateStudio);
router.delete('/:id', verifyToken, isAdmin, studioController.deleteStudio);

module.exports = router;