const pool = require('./config/db');

const sqlQuery = `
CREATE TABLE IF NOT EXISTS auditoria_logs (
    id BIGSERIAL PRIMARY KEY,
    usuario_id UUID NOT NULL,
    usuario_rol VARCHAR(50) NOT NULL,
    accion VARCHAR(20) NOT NULL, -- 'INSERT', 'UPDATE', 'SOFT-DELETE'
    tabla_afectada VARCHAR(50) NOT NULL,
    registro_id VARCHAR(50) NOT NULL,
    valores_anteriores JSONB,
    valores_nuevos JSONB,
    fecha_hora TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
`;

async function ejecutarMigracionAuditoria() {
  try {
    console.log('⏳ Creando tabla de auditoría global en Neon.tech...');
    await pool.query(sqlQuery);
    console.log('--------------------------------------------------');
    console.log('✅ ¡Tabla "auditoria_logs" creada exitosamente!');
    console.log('--------------------------------------------------');
  } catch (error) {
    console.error('❌ Error al crear la tabla de auditoría:', error.message);
  } finally {
    pool.end();
  }
}

ejecutarMigracionAuditoria();