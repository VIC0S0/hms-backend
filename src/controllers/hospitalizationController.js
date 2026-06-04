const HospitalizationModel = require('../models/hospitalizationModel');

const hospitalizationController = {
  // Ver lista de espera ordenada por urgencia
  verListaEspera: async (req, res) => {
    try {
      const lista = await HospitalizationModel.getWaitingList();
      res.json({ status: "success", data: lista });
    } catch (error) {
      res.status(500).json({ message: "Error al obtener la lista de espera." });
    }
  },

  // Ver camas libres
  verCamasDisponibles: async (req, res) => {
    try {
      const camas = await HospitalizationModel.getAvailableBeds();
      res.json({ status: "success", data: camas });
    } catch (error) {
      res.status(500).json({ message: "Error al consultar camas disponibles." });
    }
  },

  // Asignar cama a paciente en lista de espera
  ingresarPaciente: async (req, res) => {
    try {
      const { lista_espera_id, paciente_id, cama_id } = req.body;

      if (!lista_espera_id || !paciente_id || !cama_id) {
        return res.status(400).json({ message: "Todos los campos son requeridos para el ingreso." });
      }

      const nuevoIngreso = await HospitalizationModel.checkInPatientTransaction(lista_espera_id, paciente_id, cama_id);
      
      res.status(201).json({
        status: "success",
        message: "Paciente hospitalizado y cama asignada correctamente.",
        data: nuevoIngreso
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Error interno al procesar el ingreso hospitalario." });
    }
  },

  // Dar de alta médica a un paciente
  darAltaPaciente: async (req, res) => {
    try {
      const { id } = req.params; // ID de la hospitalización
      const { cama_id } = req.body; // Necesitamos el ID de la cama para liberarla

      if (!cama_id) {
        return res.status(400).json({ message: "Se requiere el ID de la cama para proceder con la liberación." });
      }

      const alta = await HospitalizationModel.checkOutPatientTransaction(id, cama_id);

      res.json({
        status: "success",
        message: "Alta médica procesada. Cama liberada con éxito.",
        data: {
          hospitalizacion_id: alta.id,
          fecha_ingreso: alta.fecha_ingreso,
          fecha_alta: alta.fecha_alta,
          dias_totales_estancia: alta.dias_estancia // Campo calculado por PostgreSQL
        }
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Error al procesar el alta médica." });
    }
  }
};

module.exports = hospitalizationController;