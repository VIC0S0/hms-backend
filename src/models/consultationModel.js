const pool = require('../config/db');

const ConsultationModel = {
  // Registrar consulta usando una Transacción SQL para asegurar consistencia
  createTransaction: async (cita_id, paciente_id, medico_id, anamnesis, cie10_codigo, tratamiento) => {
    // 1. Obtenemos un cliente único del Pool para la transacción
    const client = await pool.connect();
    
    try {
      // 2. Iniciamos la transacción
      await client.query('BEGIN');

      // 3. Insertamos la consulta (Nace con estado 'Cerrada' por defecto de la BD)
      const insertConsultaQuery = `
        INSERT INTO consultas (cita_id, paciente_id, medico_id, anamnesis, cie10_codigo, tratamiento, estado)
        VALUES ($1, $2, $3, $4, $5, $6, 'Cerrada')
        RETURNING *;
      `;
      const consultaValues = [cita_id, paciente_id, medico_id, anamnesis, cie10_codigo, tratamiento];
      const consultaResult = await client.query(insertConsultaQuery, consultaValues);
      const nuevaConsulta = consultaResult.rows[0];

      // 4. Actualizamos el estado de la cita médica a 'Completada'
      const updateCitaQuery = `
        UPDATE citas 
        SET estado = 'Completada' 
        WHERE id = $1;
      `;
      await client.query(updateCitaQuery, [cita_id]);

      // 5. Si ambas operaciones fueron exitosas, consolidamos los cambios en Neon.tech
      await client.query('COMMIT');
      
      return nuevaConsulta;

    } catch (error) {
      // Si algo falló (ej: error de red, ID inexistente), deshacemos todo lo hecho en esta tanda
      await client.query('ROLLBACK');
      throw error; // Reenviamos el error para que el controlador lo cachee
    } finally {
      // Liberamos el cliente para que pueda ser usado en otra petición
      client.release();
    }
  },

  // Crear una orden en la lista de espera para hospitalización
  createHospitalizationOrder: async (paciente_id, consulta_id, gravedad) => {
    const query = `
      INSERT INTO lista_espera_hospitalizacion (paciente_id, consulta_id, gravedad, estado)
      VALUES ($1, $2, $3, 'Espera')
      RETURNING *;
    `;
    const values = [paciente_id, consulta_id, gravedad];
    const { rows } = await pool.query(query, values);
    return rows[0];
  }
};

module.exports = ConsultationModel;