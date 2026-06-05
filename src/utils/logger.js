const pool = require('../config/db');

const registrarAuditoria = async (req, accion, tabla, registroId, anteriores = null, nuevos = null) => {
  try {
    // req.usuario se llena automáticamente gracias al middleware 'verificarToken'
    const usuarioId = req.usuario ? req.usuario.id : '00000000-0000-0000-0000-000000000000';
    const usuarioRol = req.usuario ? req.usuario.rol : 'Sistema';

    const query = `
      INSERT INTO auditoria_logs 
      (usuario_id, usuario_rol, accion, tabla_afectada, registro_id, valores_anteriores, valores_nuevos)
      VALUES ($1, $2, $3, $4, $5, $6, $7);
    `;
    
    await pool.query(query, [
      usuarioId, 
      usuarioRol, 
      accion, 
      tabla, 
      String(registroId), 
      anteriores ? JSON.stringify(anteriores) : null, 
      nuevos ? JSON.stringify(nuevos) : null
    ]);
  } catch (error) {
    console.error("❌ Error crítico al escribir en la bitácora forense:", error.message);
  }
};

module.exports = { registrarAuditoria };