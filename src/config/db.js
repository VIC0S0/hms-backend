const { Pool } = require('pg');
require('dotenv').config();

// Creamos la conexión configurando cada propiedad por separado
const pool = new Pool({
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  port: parseInt(process.env.DB_PORT || '5432'),
  ssl: {
    rejectUnauthorized: false // Requerido para Neon.tech
  }
});

// Prueba de conexión inmediata
pool.query('SELECT NOW()', (err, res) => {
  if (err) {
    console.error('❌ Error al conectar a la base de datos en Neon.tech:', err.message);
  } else {
    console.log('✅ ¡Conexión exitosa a la base de datos PostgreSQL en Neon!');
  }
});

module.exports = pool;