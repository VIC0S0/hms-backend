const pool = require('../config/db');

const AppointmentModel = {
  // 1. Verificar si el médico ya tiene una cita programada a esa hora exacta
  verificarDisponibilidad: async (medico_id, fecha_hora) => {
    const query = `
      SELECT id FROM citas 
      WHERE medico_id = $1 AND fecha_hora = $2 AND estado = 'Programada';
    `;
    const { rows } = await pool.query(query, [medico_id, fecha_hora]);
    return rows.length === 0; // Retorna true si está disponible, false si está ocupado
  },

  // 2. Crear la cita médica
  create: async (paciente_id, medico_id, fecha_hora) => {
    const query = `
      INSERT INTO citas (paciente_id, medico_id, fecha_hora)
      VALUES ($1, $2, $3)
      RETURNING *;
    `;
    const { rows } = await pool.query(query, [paciente_id, medico_id, fecha_hora]);
    return rows[0];
  },

  // 👇 NUEVA FUNCIÓN: Obtener la agenda de un médico específico
  getByMedico: async (medico_id) => {
    const query = `
      SELECT c.id AS cita_id, c.fecha_hora, p.id AS paciente_id, p.nombre, p.apellido, p.documento_identidad
      FROM citas c
      JOIN pacientes p ON c.paciente_id = p.id
      WHERE c.medico_id = $1 AND c.estado = 'Programada'
      ORDER BY c.fecha_hora ASC;
    `;
    const { rows } = await pool.query(query, [medico_id]);
    return rows;
  }
};

module.exports = AppointmentModel;