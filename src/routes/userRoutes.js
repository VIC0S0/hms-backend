const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { verificarToken, esAdministrador } = require('../middlewares/authMiddleware');

// Rutas anteriores
router.get('/usuarios', verificarToken, esAdministrador, userController.listarUsuarios);
// Agrega esta línea justo debajo de tus otras rutas de usuarios
router.get('/medicos', verificarToken, userController.listarMedicos);
router.post('/usuarios', verificarToken, esAdministrador, userController.crearUsuario);

// 👇 NUEVAS RUTAS (Usamos parámetros por URL dinámicos ':id')
router.patch('/usuarios/:id/desactivar', verificarToken, esAdministrador, userController.desactivarUsuario);
router.patch('/usuarios/:id/restablecer-clave', verificarToken, esAdministrador, userController.restablecerClave);

module.exports = router;