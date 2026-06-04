const express = require('express');
const router = express.Router();
const consultationController = require('../controllers/consultationController');
const { verificarToken } = require('../middlewares/authMiddleware');

// Ambas rutas requieren que el usuario esté autenticado en el sistema
router.post('/consultas', verificarToken, consultationController.atenderConsulta);
router.post('/consultas/:consulta_id/hospitalizar', verificarToken, consultationController.ordenarHospitalizacion);

module.exports = router;