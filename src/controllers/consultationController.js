const ConsultationModel = require('../models/consultationModel');

const consultationController = {
  // Acción para atender y cerrar una consulta médica
  atenderConsulta: async (req, res) => {
    try {
      const { cita_id, paciente_id, medico_id, anamnesis, cie10_codigo, tratamiento } = req.body;

      // Validamos campos mínimos obligatorios para una HCE (Historia Clínica Electrónica)
      if (!cita_id || !paciente_id || !medico_id || !anamnesis || !cie10_codigo || !tratamiento) {
        return res.status(400).json({ message: "Toda consulta médica requiere cita, paciente, médico, anamnesis, diagnóstico CIE-10 y tratamiento." });
      }

      // Ejecutamos el modelo transaccional
      const consultaCerrada = await ConsultationModel.createTransaction(cita_id, paciente_id, medico_id, anamnesis, cie10_codigo, tratamiento);

      res.status(201).json({
        status: "success",
        message: "Consulta Médica finalizada con éxito. Registro clínico cerrado e inmutable.",
        data: consultaCerrada
      });

    } catch (error) {
      console.error("Error al registrar consulta:", error);
      res.status(500).json({ message: "Error interno al procesar la atención médica." });
    }
  },

  // Acción para enviar un paciente a la lista de espera de hospitalización
  ordenarHospitalizacion: async (req, res) => {
    try {
      const { consulta_id } = req.params; // Extraemos el ID de la consulta desde la URL
      const { paciente_id, gravedad } = req.body; // Gravedad debe ser 'Alta', 'Media' o 'Baja'

      if (!paciente_id || !gravedad) {
        return res.status(400).json({ message: "Falta el ID del paciente o el nivel de gravedad." });
      }

      // Validar que la gravedad sea un valor permitido por las políticas del hospital
      if (!['Alta', 'Media', 'Baja'].includes(gravedad)) {
        return res.status(400).json({ message: "El nivel de gravedad debe ser estrictamente: Alta, Media o Baja." });
      }

      const ordenListaEspera = await ConsultationModel.createHospitalizationOrder(paciente_id, consulta_id, gravedad);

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