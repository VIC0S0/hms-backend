const pool = require('../config/db');

const UserModel = {
  findByEmail: async (email) => {
    const query = `
      SELECT u.*, r.nombre AS rol_nombre 
      FROM usuarios u
      JOIN roles r ON u.role_id = r.id
      WHERE u.email = $1 AND u.is_active = true;
    `;
    const { rows } = await pool.query(query, [email]);
    return rows[0];
  },

  create: async (role_id, nombre_completo, email, passwordHash) => {
    const query = `
      INSERT INTO usuarios (role_id, nombre_completo, email, password_hash)
      VALUES ($1, $2, $3, $4)
      RETURNING id, role_id, nombre_completo, email, is_active, created_at;
    `;
    const values = [role_id, nombre_completo, email, passwordHash];
    const { rows } = await pool.query(query, values);
    return rows[0];
  },

  getAll: async () => {
    const query = `
      SELECT u.id, u.nombre_completo, u.email, u.is_active, u.created_at, r.nombre AS rol
      FROM usuarios u
      JOIN roles r ON u.role_id = r.id
      ORDER BY u.created_at DESC;
    `;
    const { rows } = await pool.query(query);
    return rows;
  },

  // 👇 NUEVA FUNCIÓN 1: Borrado Lógico (Desactivación)
  softDelete: async (id) => {
    const query = `
      UPDATE usuarios 
      SET is_active = false 
      WHERE id = $1 
      RETURNING id, nombre_completo, is_active;
    `;
    const { rows } = await pool.query(query, [id]);
    return rows[0];
  },

  // 👇 NUEVA FUNCIÓN 2: Actualizar contraseña (Restablecer)
  updatePassword: async (id, passwordHash) => {
    const query = `
      UPDATE usuarios 
      SET password_hash = $1 
      WHERE id = $2 
      RETURNING id, nombre_completo, email;
    `;
    const { rows } = await pool.query(query, [passwordHash, id]);
    return rows[0];
  },

  // 👇 NUEVA FUNCIÓN: Obtener estrictamente los médicos activos
  getDoctors: async () => {
    const query = `
      SELECT u.id, u.nombre_completo 
      FROM usuarios u
      JOIN roles r ON u.role_id = r.id
      WHERE r.nombre = 'Médico' AND u.is_active = true
      ORDER BY u.nombre_completo ASC;
    `;
    const { rows } = await pool.query(query);
    return rows;
  }
};

module.exports = UserModel;