const pool = require('./config/db');

// Definimos el diseño de ambas tablas en una sola cadena de comandos SQL
const sqlQuery = `
CREATE TABLE IF NOT EXISTS facturas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paciente_id UUID NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
    subtotal NUMERIC(10, 2) DEFAULT 0.00 NOT NULL,
    descuento_seguro NUMERIC(10, 2) DEFAULT 0.00 NOT NULL,
    total_pagar NUMERIC(10, 2) DEFAULT 0.00 NOT NULL,
    estado VARCHAR(20) DEFAULT 'Pendiente' NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_factura_estado CHECK (estado IN ('Pendiente', 'Pagada'))
);

CREATE TABLE IF NOT EXISTS factura_detalles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    factura_id UUID NOT NULL REFERENCES facturas(id) ON DELETE CASCADE,
    concepto VARCHAR(150) NOT NULL,
    cantidad INT NOT NULL,
    precio_unitario NUMERIC(10, 2) NOT NULL,
    total_concepto NUMERIC(10, 2) GENERATED ALWAYS AS (cantidad * precio_unitario) STORED, -- Operación matemática inmutable válida
    referencia_id UUID
);
`;

async function ejecutarMigracionFinanciera() {
  try {
    console.log('⏳ Creando tablas de facturación en Neon.tech...');
    
    // Ejecutamos el bloque de comandos estructurados
    await pool.query(sqlQuery);
    
    console.log('--------------------------------------------------');
    console.log('✅ ¡Tablas "facturas" y "factura_detalles" creadas con éxito!');
    console.log('--------------------------------------------------');
  } catch (error) {
    console.error('❌ Error al crear las tablas financieras:', error.message);
  } finally {
    // Cerramos el pool de conexiones de este script
    pool.end();
  }
}

ejecutarMigracionFinanciera();