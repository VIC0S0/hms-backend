const express = require('express');
const router = express.Router();
const hospitalizationController = require('../controllers/hospitalizationController');
const { verificarToken } = require('../middlewares/authMiddleware');

// Todas las rutas requieren token de inicio de sesión activo
router.get('/hospitalizacion/espera', verificarToken, hospitalizationController.verListaEspera);
router.get('/hospitalizacion/camas-libres', verificarToken, hospitalizationController.verCamasDisponibles);
router.post('/hospitalizacion/ingreso', verificarToken, hospitalizationController.ingresarPaciente);
router.patch('/hospitalizacion/:id/alta', verificarToken, hospitalizationController.darAltaPaciente);

// Agrega estas líneas limpias dentro de tu archivo de rutas de hospitalización:
router.get('/hospitalizaciones/zonas', verificarToken, hospitalizationController.obtenerZonas);
router.get('/hospitalizaciones/habitaciones', verificarToken, hospitalizationController.obtenerHabitaciones);

router.post('/hospitalizaciones/zonas', verificarToken, hospitalizationController.crearZona);
router.post('/hospitalizaciones/habitaciones', verificarToken, hospitalizationController.crearHabitacion);
router.post('/hospitalizaciones/camas', verificarToken, hospitalizationController.crearCama);

// Agrega estas líneas limpias dentro de tu archivo de rutas de hospitalización 🚀
router.get('/hospitalizaciones/activos', verificarToken, hospitalizationController.listarHospitalizados);
router.patch('/hospitalizaciones/:id/alta', verificarToken, hospitalizationController.darAltaPaciente);

module.exports = router;