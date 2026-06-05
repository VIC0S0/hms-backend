const express = require('express');
const router = express.Router();
const pharmacyController = require('../controllers/pharmacyController');
const { verificarToken } = require('../middlewares/authMiddleware');

router.get('/farmacia/medicamentos', verificarToken, pharmacyController.listarMedicamentos);
router.post('/farmacia/medicamentos', verificarToken, pharmacyController.crearMedicamento);
router.get('/farmacia/proveedores', verificarToken, pharmacyController.listarProveedores);
router.post('/farmacia/proveedores', verificarToken, pharmacyController.crearProveedor);
router.get('/farmacia/recetas-pendientes', verificarToken, pharmacyController.listarPacientesConReceta);
router.get('/farmacia/recetas-pendientes/:consulta_id', verificarToken, pharmacyController.verDetalleRecetaPaciente);
router.patch('/farmacia/recetas/:id/dispensar', verificarToken, pharmacyController.dispensarLineaReceta);
router.patch('/farmacia/medicamentos/abastecer-ponderado', verificarToken, pharmacyController.abastecerPonderado);

module.exports = router;