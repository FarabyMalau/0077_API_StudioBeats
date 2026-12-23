const express = require('express');
const router = express.Router();
const rentalController = require('../controllers/rentalController');
const { verifyToken } = require('../middleware/authMiddleware');

router.use(verifyToken);

router.get('/', rentalController.getAllRentals);
router.post('/', rentalController.createRental);
router.put('/:id', rentalController.updateRental);
router.delete('/:id', rentalController.deleteRental);

module.exports = router;
