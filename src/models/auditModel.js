const pool = require('../config/db');

const AuditModel = {
  // 1. Registrar una acción en la bitácora
  registrarLog: async (usuario_id, usuario_rol, accion, tabla, registro_id, antes, despues) => {
    // Busca la consulta SQL que lee los logs de auditoría en tu Backend y cámbiala por esta:
const query = `
  SELECT a.id, a.usuario_id, a.usuario_rol, a.accion, a.tabla_afectada, 
         a.registro_id, a.valores_anteriores, a.valores_nuevos, a.fecha_hora,
         u.nombre_completo AS usuario_nombre -- 🚀 Cruzamos el ID para obtener el nombre real de quien operó
  FROM auditoria_logs a
  LEFT JOIN usuarios u ON a.usuario_id = u.id
  ORDER BY a.fecha_hora DESC
  LIMIT 50;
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