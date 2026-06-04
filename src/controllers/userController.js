const UserModel = require('../models/userModel');
const bcrypt = require('bcryptjs');

const userController = {
  listarUsuarios: async (req, res) => {
    try {
      const usuarios = await UserModel.getAll();
      res.json({ status: "success", data: usuarios });
    } catch (error) {
      console.error("Error al listar usuarios:", error);
      res.status(500).json({ message: "Error al obtener la lista de usuarios." });
    }
  },

  crearUsuario: async (req, res) => {
    try {
      const { role_id, nombre_completo, email, password } = req.body;
      if (!role_id || !nombre_completo || !email || !password) {
        return res.status(400).json({ message: "Todos los campos son obligatorios." });
      }
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(password, salt);
      const nuevoUsuario = await UserModel.create(role_id, nombre_completo, email, passwordHash);
      res.status(201).json({ status: "success", message: "Usuario creado exitosamente.", data: nuevoUsuario });
    } catch (error) {
      if (error.code === '23505') {
        return res.status(400).json({ message: "El correo electrónico ya está registrado." });
      }
      console.error("Error al crear usuario:", error);
      res.status(500).json({ message: "Error interno al registrar el usuario." });
    }
  },

  // 👇 NUEVA ACCIÓN: Procesar Borrado Lógico
  desactivarUsuario: async (req, res) => {
    try {
      const { id } = req.params; // Extraemos el ID del usuario directamente de la URL

      const usuarioModificado = await UserModel.softDelete(id);
      
      if (!usuarioModificado) {
        return res.status(404).json({ message: "Usuario no encontrado." });
      }

      res.json({
        status: "success",
        message: `El usuario ${usuarioModificado.nombre_completo} ha sido desactivado del sistema.`,
        data: usuarioModificado
      });
    } catch (error) {
      console.error("Error al desactivar usuario:", error);
      res.status(500).json({ message: "Error al desactivar el usuario." });
    }
  },

  // 👇 NUEVA ACCIÓN: Restablecer Clave a una Genérica
  restablecerClave: async (req, res) => {
    try {
      const { id } = req.params;
      const claveGenerica = "Temporal2026*"; // Contraseña por defecto

      // Encriptamos la clave genérica
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(claveGenerica, salt);

      const usuarioModificado = await UserModel.updatePassword(id, passwordHash);

      if (!usuarioModificado) {
        return res.status(404).json({ message: "Usuario no encontrado." });
      }

      res.json({
        status: "success",
        message: `Contraseña del usuario ${usuarioModificado.nombre_completo} restablecida a: ${claveGenerica}`
      });
    } catch (error) {
      console.error("Error al restablecer contraseña:", error);
      res.status(500).json({ message: "Error al restablecer la contraseña." });
    }
  },

  // 👇 NUEVA ACCIÓN: Listar solo médicos para otros módulos
  listarMedicos: async (req, res) => {
    try {
      const medicos = await UserModel.getDoctors();
      res.json({ status: "success", data: medicos });
    } catch (error) {
      console.error("Error al listar médicos:", error);
      res.status(500).json({ message: "Error al obtener la lista de médicos disponibles." });
    }
  }
};

module.exports = userController;