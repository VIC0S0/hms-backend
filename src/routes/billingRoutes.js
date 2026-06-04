const express = require('express');
const router = express.Router();
const billingController = require('../controllers/billingController');
const { verificarToken } = require('../middlewares/authMiddleware');

// Rutas protegidas para cobros y liquidaciones en caja
router.post('/facturacion/generar', verificarToken, billingController.generarFactura);
router.get('/facturacion/:id', verificarToken, billingController.verDetalleFactura);
router.delete('/facturacion/detalles/:detalle_id/cancelar-despacho', verificarToken, billingController.cancelarMedicamentoFacturado);

module.exports = router;