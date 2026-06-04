const pool = require('../config/db');

const AuditModel = {
  // 1. Registrar una acción en la bitácora
  registrarLog: async (usuario_id, usuario_rol, accion, tabla, registro_id, antes, despues) => {
    const query = `
      INSERT INTO auditoria_logs (usuario_id, usuario_rol, accion, tabla_afectada, registro_id, valores_anteriores, valores_nuevos)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *;
    `;
    const values = [
      usuario_id,
      usuario_rol,
      accion,
      tabla,
      registro_id,
      antes ? JSON.stringify(antes) : null, // Convierte objeto a texto JSON para PostgreSQL
      despues ? JSON.stringify(despues) : null
    ];
    const { rows } = await pool.query(query, values);
    return rows[0];
  },

  // 2. Obtener todos los logs ordenados por el más reciente (Para el Dashboard de Control)
  obtenerTodos: async () => {
    const query = `SELECT * FROM auditoria_logs ORDER BY fecha_hora DESC;`;
    const { rows } = await pool.query(query);
    return rows;
  }
};

module.exports = AuditModel;