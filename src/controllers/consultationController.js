const ConsultationModel = require('../models/consultationModel');
const pool = require('../config/db');
const { registrarAuditoria } = require('../utils/logger');

const consultationController = {
  guardarConsulta: async (req, res) => {
    const { cita_id, paciente_id, medico_id, anamnesis, cie10_codigo, medicamentos_recetados } = req.body;
    
    // Iniciamos una transacción para asegurar consistencia ACID
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // 1. Insertar la Consulta Médica
      const qConsulta = `
        INSERT INTO consultas (cita_id, paciente_id, medico_id, anamnesis, cie10_codigo, tratamiento, estado)
        VALUES ($1, $2, $3, $4, $5, $6, 'Cerrada') RETURNING *;
      `;
      // Concatenamos las instrucciones de medicamentos para el campo texto 'tratamiento'
      const tratamientoResumen = medicamentos_recetados.map(m => `${m.nombre_comercial}: Cant: ${m.cantidad} (${m.instrucciones})`).join(' | ');
      
      const resConsulta = await client.query(qConsulta, [cita_id, paciente_id, medico_id, anamnesis, cie10_codigo, tratamientoResumen]);
      const nuevaConsulta = resConsulta.rows[0];

      // 2. Insertar cada línea de la Receta Médica en bucle
      const qReceta = `
        INSERT INTO recetas (consulta_id, medicamento_id, cantidad, instrucciones, estado)
        VALUES ($1, $2, $3, $4, 'Pendiente') RETURNING *;
      `;

      for (const med of medicamentos_recetados) {
        await client.query(qReceta, [nuevaConsulta.id, med.medicamento_id, med.cantidad, med.instrucciones]);
      }

      // 3. Cambiar el estado de la Cita a Completada
      await client.query("UPDATE citas SET estado = 'Completada' WHERE id = $1", [cita_id]);

      // 4. Bitácora de Auditoría Forense
      await registrarAuditoria(
        req, 
        'INSERT', 
        'consultas', 
        nuevaConsulta.id, 
        null, 
        { consulta: nuevaConsulta, recetas_emitidas: medicamentos_recetados }
      );

      await client.query('COMMIT');
      res.json({ status: "success", message: "Consulta y recetas procesadas con éxito.", data: nuevaConsulta });
    } catch (error) {
      await client.query('ROLLBACK');
      console.error(error);
      res.status(500).json({ message: "Error atómico al procesar la consulta clínica." });
    } finally {
      client.release();
    }
  },

  // Acción para enviar un paciente a la lista de espera de hospitalización
  ordenarHospitalizacion: async (req, res) => {
  try {
    const { consulta_id } = req.params; 
    const { paciente_id, gravedad } = req.body; 

    if (!paciente_id || !gravedad) {
      return res.status(400).json({ message: "Falta el ID del paciente o el nivel de gravedad." });
    }

    if (!['Alta', 'Media', 'Baja'].includes(gravedad)) {
      return res.status(400).json({ message: "El nivel de gravedad debe ser estrictamente: Alta, Media o Baja." });
    }

    const ordenListaEspera = await ConsultationModel.createHospitalizationOrder(paciente_id, consulta_id, gravedad);

    // 🚀 GATILLO FORENSE: Registramos la orden en la bitácora global
    const { registrarAuditoria } = require('../utils/logger');
    await registrarAuditoria(
      req,
      'INSERT',
      'hospitalizaciones_espera',
      ordenListaEspera.id,
      null,
      { info: "Orden de internamiento emitida por triage médico", paciente_id, gravedad, consulta_id }
    );

    res.status(201).json({
      status: "success",
      message: `Orden de hospitalización generada. Paciente ingresado a lista de espera con prioridad: ${gravedad}.`,
      data: ordenListaEspera
    });

  } catch (error) {
    console.error("Error al ordenar hospitalización:", error);
    res.status(500).json({ message: "Error interno al procesar la orden de hospitalización." });
  }
}
};

module.exports = consultationController;