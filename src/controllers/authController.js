const UserModel = require('../models/userModel');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const authController = {
  // Función para iniciar sesión (Login)
  login: async (req, res) => {
    try {
      const { email, password } = req.body;

      // 1. Validar que el usuario envíe ambos campos
      if (!email || !password) {
        return res.status(400).json({ message: "Por favor, ingresa correo y contraseña." });
      }

      // 2. Buscar al usuario en la base de datos
      const user = await UserModel.findByEmail(email);
      if (!user) {
        return res.status(401).json({ message: "Credenciales incorrectas o usuario inactivo." });
      }

      // 3. Comparar la contraseña ingresada con el hash guardado en la base de datos
      const isMatch = await bcrypt.compare(password, user.password_hash);
      if (!isMatch) {
        return res.status(401).json({ message: "Credenciales incorrectas." });
      }

      // 4. Si todo es correcto, crear el Token JWT (el pase digital)
      // Guardamos dentro del token el ID del usuario y su Rol para usarlo en la auditoría futura
      const token = jwt.sign(
        { id: user.id, rol: user.rol_nombre },
        process.env.JWT_SECRET,
        { expiresIn: '8h' } // El token expira automáticamente en 8 horas
      );

      // 5. Responder al cliente con el token y los datos básicos del usuario
      res.json({
        status: "success",
        token,
        user: {
          id: user.id,
          nombre: user.nombre_completo,
          email: user.email,
          rol: user.rol_nombre
        }
      });

    } catch (error) {
      console.error("Error en Login:", error);
      res.status(500).json({ message: "Error interno del servidor al iniciar sesión." });
    }
  }
};

module.exports = authController;