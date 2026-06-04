const express = require('express');
const router = express.Router();
const patientController = require('../controllers/patientController');
const appointmentController = require('../controllers/appointmentController');
const { verificarToken } = require('../middlewares/authMiddleware');

// Nota: No usamos 'esAdministrador' porque estas rutas las maneja el Rol 'Recepcionista' o 'Administrador'
// Con verificarToken nos aseguramos de que al menos estén autenticados en el sistema

// Rutas de Pacientes
router.post('/pacientes', verificarToken, patientController.registrarPaciente);
router.get('/pacientes', verificarToken, patientController.listarPacientes);

router.patch('/pacientes/:id/desactivar', verificarToken, patientController.desactivarPaciente);

// Rutas de Citas
router.post('/citas', verificarToken, appointmentController.agendarCita);
// Agrega esta línea al final de tus rutas de citas
router.get('/citas/mis-citas', verificarToken, appointmentController.listarMisCitas);

module.exports = router;