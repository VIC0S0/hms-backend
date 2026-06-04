const AuditModel = require('../models/auditModel');

const auditController = {
  listarHistorial: async (req, res) => {
    try {
      const logs = await AuditModel.obtenerTodos();
      res.json({ status: "success", data: logs });
    } catch (error) {
      res.status(500).json({ message: "Error al recuperar el historial de auditoría." });
    }
  }
};

module.exports = auditController;