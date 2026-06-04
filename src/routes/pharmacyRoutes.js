const express = require('express');
const router = express.Router();
const pharmacyController = require('../controllers/pharmacyController');
const { verificarToken } = require('../middlewares/authMiddleware');

// Rutas protegidas para la gestión de farmacia
router.post('/farmacia/medicamentos', verificarToken, pharmacyController.crearMedicamento);
router.patch('/farmacia/medicamentos/:id/abastecer', verificarToken, pharmacyController.abastecerMedicamento);
router.get('/farmacia/alertas-stock', verificarToken, pharmacyController.verAlertasStock);
router.post('/farmacia/recetas/:receta_id/dispensar', verificarToken, pharmacyController.dispensarRecetaMedica);

module.exports = router;