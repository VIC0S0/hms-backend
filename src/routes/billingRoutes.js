const express = require('express');
const router = express.Router();
const billingController = require('../controllers/billingController');
const { verificarToken } = require('../middlewares/authMiddleware');

// 1. Las rutas fijas y específicas van PRIMERO 🚀
router.post('/facturacion/generar', verificarToken, billingController.generarFactura);
router.get('/facturacion/pendientes-caja', verificarToken, billingController.listarPendientesCaja); // <-- Subir aquí
router.patch('/facturacion/:id/pagar', verificarToken, billingController.procesarPago);
// 2. Las rutas dinámicas con variables (:id) van al FINAL
router.get('/facturacion/:id', verificarToken, billingController.verDetalleFactura);
router.delete('/facturacion/detalles/:detalle_id/cancelar-despacho', verificarToken, billingController.cancelarMedicamentoFacturado);

module.exports = router;