const pool = require('../config/db');

const PatientModel = {
  // 1. Crear un paciente
  create: async (documento_identidad, nombre, apellido, fecha_nacimiento, genero, telefono, email) => {
    const query = `
      INSERT INTO pacientes (documento_identidad, nombre, apellido, fecha_nacimiento, genero, telefono, email)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *;
    `;
    const values = [documento_identidad, nombre, apellido, fecha_nacimiento, genero, telefono, email];
    const { rows } = await pool.query(query, values);
    return rows[0];
  },

  // 2. Obtener solo los pacientes activos (Regla de negocio)
  getAllActive: async () => {
    const query = `SELECT * FROM pacientes WHERE estado = 'Activo' ORDER BY apellido ASC;`;
    const { rows } = await pool.query(query);
    return rows;
  },

  // 3. Borrado lógico (Cambiar estado a 'Inactivo')
  softDelete: async (id) => {
    const query = `
      UPDATE pacientes 
      SET estado = 'Inactivo' 
      WHERE id = $1 
      RETURNING id, nombre, apellido, estado;
    `;
    const { rows } = await pool.query(query, [id]);
    return rows[0];
  }
};

module.exports = PatientModel;