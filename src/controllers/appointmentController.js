const AppointmentModel = require('../models/appointmentModel');
const { registrarAuditoria } = require('../utils/logger');

const appointmentController = {
  agendarCita: async (req, res) => {
    try {
      const { paciente_id, medico_id, fecha_hora } = req.body; // fecha_hora viene en formato ISO (ej: "2026-06-15T14:30:00Z")

      if (!paciente_id || !medico_id || !fecha_hora) {
        return res.status(400).json({ message: "Todos los campos son obligatorios." });
      }

      const fechaCita = new Date(fecha_hora);

      // --- REGLA 1: Solo fechas posteriores a hoy (T+1) ---
      const manana = new Date();
      manana.setDate(manana.getDate() + 1);
      manana.setHours(0, 0, 0, 0); // Inicio del día de mañana

      if (fechaCita < manana) {
        return res.status(400).json({ message: "Regla del Hospital: Las citas deben agendarse al menos con un día de anticipación (A partir de mañana)." });
      }

      // --- REGLA 2: Intervalos exactos de 30 minutos ---
      const minutos = fechaCita.getMinutes();
      const segundos = fechaCita.getSeconds();

      if ((minutos !== 0 && minutos !== 30) || segundos !== 0) {
        return res.status(400).json({ message: "Regla del Hospital: Las citas solo se pueden agendar en intervalos exactos de 30 minutos (ej: 14:00 o 14:30)." });
      }

      // --- REGLA 3: Verificar disponibilidad del médico ---
      const medicoDisponible = await AppointmentModel.verificarDisponibilidad(medico_id, fecha_hora);
      if (!medicoDisponible) {
        return res.status(400).json({ message: "El médico ya cuenta con una cita asignada para este horario exacto." });
      }

      // Si pasa todas las reglas, se guarda
      const nuevaCita = await AppointmentModel.create(paciente_id, medico_id, fecha_hora);
      res.status(201).json({
        status: "success",
        message: "Cita agendada exitosamente.",
        data: nuevaCita
      });

      await registrarAuditoria(
      req,               // Pasa el objeto req para saber que fue la recepcionista María
      'INSERT',          // Acción ejecutada
      'citas',           // Tabla afectada
      nuevaCita.id,      // ID de la cita creada
      null,              // No hay valores anteriores por ser un insert nuevo
      { 
        info: "Cita programada exitosamente",
        paciente_vinculado: paciente_id, 
        medico_asignado: medico_id, 
        agenda_horario: fecha_hora 
      } // Valores nuevos estructurados
      );

    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Error interno al agendar la cita." });
    }
  },

  // 👇 NUEVA ACCIÓN: Listar citas del médico autenticado
  listarMisCitas: async (req, res) => {
    try {
      // req.usuario.id viene del token del médico que inició sesión
      const citas = await AppointmentModel.getByMedico(req.usuario.id);
      res.json({ status: "success", data: citas });
    } catch (error) {
      res.status(500).json({ message: "Error al obtener la agenda médica." });
    }
  }
};

module.exports = appointmentController;