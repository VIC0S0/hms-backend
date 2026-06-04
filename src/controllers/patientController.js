const PatientModel = require('../models/patientModel');

const patientController = {
  registrarPaciente: async (req, res) => {
    try {
      const { documento_identidad, nombre, apellido, fecha_nacimiento, genero, telefono, email } = req.body;

      if (!documento_identidad || !nombre || !apellido || !fecha_nacimiento) {
        return res.status(400).json({ message: "Los campos de identidad, nombre, apellido y fecha de nacimiento son obligatorios." });
      }

      const nuevoPaciente = await PatientModel.create(documento_identidad, nombre, apellido, fecha_nacimiento, genero, telefono, email);
      res.status(201).json({ status: "success", data: nuevoPaciente });
    } catch (error) {
      if (error.code === '23505') {
        return res.status(400).json({ message: "El documento de identidad ya está registrado." });
      }
      console.error(error);
      res.status(500).json({ message: "Error al registrar el paciente." });
    }
  },

  listarPacientes: async (req, res) => {
    try {
      const pacientes = await PatientModel.getAllActive();
      res.json({ status: "success", data: pacientes });
    } catch (error) {
      res.status(500).json({ message: "Error al obtener pacientes." });
    }
  },

  // Modifica solo esta función dentro de patientController.js
  desactivarPaciente: async (req, res) => {
    try {
      const { id } = req.params;
      
      // Importamos el modelo de auditoría de forma interna para esta acción
      const AuditModel = require('../models/auditModel');

      // 1. Ejecutamos la desactivación en la base de datos
      const paciente = await PatientModel.softDelete(id);
      if (!paciente) return res.status(404).json({ message: "Paciente no encontrado." });

      // 2. 🚀 INYECCIÓN DE AUDITORÍA GLOBAL
      // req.usuario contiene el ID y ROL de quien hace la petición (inyectado por el guardia authMiddleware)
      await AuditModel.registrarLog(
        req.usuario.id,
        req.usuario.rol,
        'SOFT-DELETE',
        'pacientes',
        paciente.id,
        { estado_anterior: 'Activo' }, // Valores anteriores
        { estado_nuevo: paciente.estado } // Valores nuevos
      );

      res.json({ status: "success", message: "Paciente marcado como Inactivo y auditado.", data: paciente });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Error al desactivar el paciente." });
    }
  }
};

module.exports = patientController;