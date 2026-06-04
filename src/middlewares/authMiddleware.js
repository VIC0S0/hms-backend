const jwt = require('jsonwebtoken');

const authMiddleware = {
  // 1. Filtro general: Verifica que el usuario haya iniciado sesión y tenga un token válido
  verificarToken: (req, res, next) => {
    // Los tokens se envían en la cabecera 'Authorization' como: "Bearer TOKEN"
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Extrae solo el texto del token

    if (!token) {
      return res.status(403).json({ message: "Acceso denegado. No se proporcionó un token." });
    }

    try {
      // Validamos el token usando nuestra clave secreta del .env
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.usuario = decoded; // Guardamos los datos del usuario dentro de la petición para usarlo después
      next(); // ¡Todo bien! Le permitimos pasar al siguiente paso (Controlador)
    } catch (error) {
      return res.status(401).json({ message: "Token inválido o expirado." });
    }
  },

  // 2. Filtro específico: Solo permite el paso si el rol es 'Administrador'
  esAdministrador: (req, res, next) => {
    // req.usuario fue creado en el paso anterior por 'verificarToken'
    if (req.usuario && req.usuario.rol === 'Administrador') {
      next(); // Es administrador, puede pasar
    } else {
      return res.status(403).json({ message: "Acceso denegado. Se requieren permisos de Administrador." });
    }
  }
};

module.exports = authMiddleware;