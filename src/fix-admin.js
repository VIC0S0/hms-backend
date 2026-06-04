const pool = require('./config/db');
const bcrypt = require('bcryptjs');

async function restaurarAdmin() {
  try {
    const contrasenaClara = 'AdminHospital2026!';
    
    // 1. Generamos el hash usando la librería local de tu proyecto
    console.log('Generando hash seguro...');
    const salt = await bcrypt.genSalt(10);
    const nuevoHash = await bcrypt.hash(contrasenaClara, salt);

    // 2. Actualizamos al administrador en la base de datos
    const query = `
      UPDATE usuarios 
      SET password_hash = $1 
      WHERE email = 'admin@hospital.com'
      RETURNING id, email;
    `;
    
    const { rows } = await pool.query(query, [nuevoHash]);

    if (rows.length > 0) {
      console.log('--------------------------------------------------');
      console.log('✅ ¡Contraseña del Administrador actualizada con éxito!');
      console.log(`📧 Correo: ${rows[0].email}`);
      console.log(`🔑 Nueva Clave: ${contrasenaClara}`);
      console.log('--------------------------------------------------');
    } else {
      console.log('❌ No se encontró ningún usuario con el correo admin@hospital.com');
    }

  } catch (error) {
    console.error('❌ Error ejecutando el script:', error);
  } finally {
    // Cerramos la conexión a la base de datos para que el script termine
    pool.end();
  }
}

restaurarAdmin();