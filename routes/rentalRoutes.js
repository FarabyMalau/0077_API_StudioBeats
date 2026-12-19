const express = require('express');
const router = express.Router();
const rentalController = require('../controllers/rentalController');
const { verifyToken, isAdmin } = require('../middleware/authMiddleware');

router.get('/', verifyToken, rentalController.getAllRentals);
router.post('/', verifyToken, rentalController.createRental);
router.put('/:id', verifyToken, rentalController.updateRental);
router.delete('/:id', verifyToken, isAdmin, rentalController.deleteRental);

module.exports = router;
