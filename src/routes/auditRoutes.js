const express = require('express');
const router = express.Router();
const auditController = require('../controllers/auditController');
const { verificarToken, esAdministrador } = require('../middlewares/authMiddleware');

// Ruta protegida por token y rol estricto de Administrador
router.get('/auditoria/logs', verificarToken, esAdministrador, auditController.listarHistorial);

module.exports = router;