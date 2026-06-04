const pool = require('../config/db');

const HospitalizationModel = {
  // 1. Obtener la lista de espera ordenada por gravedad y fecha de llegada
  getWaitingList: async () => {
    const query = `
      SELECT le.id, le.gravedad, le.created_at, p.nombre, p.apellido, p.documento_identidad, le.paciente_id
      FROM lista_espera_hospitalizacion le
      JOIN pacientes p ON le.paciente_id = p.id
      WHERE le.estado = 'Espera'
      ORDER BY 
        CASE le.gravedad 
          WHEN 'Alta' THEN 1 
          WHEN 'Media' THEN 2 
          WHEN 'Baja' THEN 3 
        END ASC, 
        le.created_at ASC; -- Primero los más graves, luego por orden de llegada
    `;
    const { rows } = await pool.query(query);
    return rows;
  },

  // 2. Ver qué camas están totalmente libres en el hospital
  getAvailableBeds: async () => {
    const query = `
      SELECT c.id AS cama_id, c.numero_cama, h.numero_habitacion, z.nombre AS zona_nombre
      FROM camas c
      JOIN habitaciones h ON c.habitacion_id = h.id
      JOIN zonas z ON h.zona_id = z.id
      WHERE c.estado = 'Disponible'
      ORDER BY z.nombre, h.numero_habitacion;
    `;
    const { rows } = await pool.query(query);
    return rows;
  },

  // 3. TRANSACCIÓN: Ingresar al paciente al hospital y asignarle la cama
  checkInPatientTransaction: async (lista_espera_id, paciente_id, cama_id) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // A. Cambiar estado en la lista de espera a 'Asignado'
      await client.query(
        `UPDATE lista_espera_hospitalizacion SET estado = 'Asignado' WHERE id = $1`,
        [lista_espera_id]
      );

      // B. Cambiar estado de la cama física a 'Ocupada'
      await client.query(
        `UPDATE camas SET estado = 'Ocupada' WHERE id = $1`,
        [cama_id]
      );

      // C. Crear el registro de la hospitalización activa
      const insertHosp = `
        INSERT INTO hospitalizaciones (paciente_id, cama_id, fecha_ingreso, estado)
        VALUES ($1, $2, CURRENT_TIMESTAMP, 'Activo')
        RETURNING *;
      `;
      const { rows } = await client.query(insertHosp, [paciente_id, cama_id]);

      await client.query('COMMIT');
      return rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },

  // 4. TRANSACCIÓN: Dar de alta al paciente y liberar la cama
  // 4. TRANSACCIÓN: Dar de alta al paciente, calcular estancia y liberar la cama
  checkOutPatientTransaction: async (hospitalizacion_id, cama_id) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // A. Registrar fecha de alta, calcular días transcurridos y cambiar estado
      const updateHosp = `
        UPDATE hospitalizaciones 
        SET 
          fecha_alta = CURRENT_TIMESTAMP, 
          estado = 'Alta Medica',
          dias_estancia = EXTRACT(DAY FROM (CURRENT_TIMESTAMP - fecha_ingreso))::INT -- Calculado aquí de forma segura
        WHERE id = $1 
        RETURNING *;
      `;
      const { rows } = await client.query(updateHosp, [hospitalizacion_id]);

      // B. Liberar la cama física (vuelve a estar disponible)
      await client.query(
        `UPDATE camas SET estado = 'Disponible' WHERE id = $1`,
        [cama_id]
      );

      await client.query('COMMIT');
      return rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
};

module.exports = HospitalizationModel;