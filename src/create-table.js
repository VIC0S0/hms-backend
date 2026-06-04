const pool = require('./config/db');

const sqlQuery = `
CREATE TABLE IF NOT EXISTS hospitalizaciones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paciente_id UUID NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
    cama_id UUID NOT NULL REFERENCES camas(id) ON DELETE RESTRICT,
    fecha_ingreso TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_alta TIMESTAMP WITH TIME ZONE,
    dias_estancia INT DEFAULT 0 NOT NULL, -- Modificado a columna estándar para corregir el bug
    estado VARCHAR(20) DEFAULT 'Activo' NOT NULL,
    CONSTRAINT chk_hosp_estado CHECK (estado IN ('Activo', 'Alta Medica'))
);
`;

async function ejecutarMigracion() {
  try {
    console.log('⏳ Enviando orden de creación de tabla a Neon.tech...');
    await pool.query(sqlQuery);
    console.log('--------------------------------------------------');
    console.log('✅ ¡Tabla "hospitalizaciones" creada exitosamente desde Node.js!');
    console.log('--------------------------------------------------');
  } catch (error) {
    console.error('❌ Error al crear la tabla de forma interna:', error.message);
  } finally {
    pool.end();
  }
}

ejecutarMigracion();