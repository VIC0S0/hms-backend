const express = require('express');
const router = express.Router();
const hospitalizationController = require('../controllers/hospitalizationController');
const { verificarToken } = require('../middlewares/authMiddleware');

// Todas las rutas requieren token de inicio de sesión activo
router.get('/hospitalizacion/espera', verificarToken, hospitalizationController.verListaEspera);
router.get('/hospitalizacion/camas-libres', verificarToken, hospitalizationController.verCamasDisponibles);
router.post('/hospitalizacion/ingreso', verificarToken, hospitalizationController.ingresarPaciente);
router.patch('/hospitalizacion/:id/alta', verificarToken, hospitalizationController.darAltaPaciente);

module.exports = router;