const PharmacyModel = require('../models/pharmacyModel');

const pharmacyController = {
  // Acción para registrar un medicamento por primera vez
  crearMedicamento: async (req, res) => {
    try {
      const { codigo, nombre, stock, stock_minimo, precio_unitario } = req.body;

      if (!codigo || !nombre || stock === undefined || !precio_unitario) {
        return res.status(400).json({ message: "Código, nombre, stock inicial y precio unitario son obligatorios." });
      }

      const nuevoMedicamento = await PharmacyModel.createMedicine(codigo, nombre, stock, stock_minimo || 10, precio_unitario);
      res.status(201).json({ status: "success", data: nuevoMedicamento });
    } catch (error) {
      if (error.code === '23505') {
        return res.status(400).json({ message: "El código de medicamento ya está registrado." });
      }
      res.status(500).json({ message: "Error al registrar el medicamento." });
    }
  },

  // Acción para abastecer el inventario (Compra)
  abastecerMedicamento: async (req, res) => {
    try {
      const { id } = req.params; // ID del medicamento
      const { cantidad } = req.body;

      if (!cantidad || cantidad <= 0) {
        return res.status(400).json({ message: "La cantidad a abastecer debe ser mayor a cero." });
      }

      const actualizado = await PharmacyModel.addStock(id, cantidad);
      if (!actualizado) return res.status(404).json({ message: "Medicamento no encontrado." });

      res.json({ status: "success", message: "Inventario actualizado correctamente.", data: actualizado });
    } catch (error) {
      res.status(500).json({ message: "Error al abastecer inventario." });
    }
  },

  // Acción para ver alertas de stock bajo
  verAlertasStock: async (req, res) => {
    try {
      const alertas = await PharmacyModel.getLowStockAlerts();
      res.json({ status: "success", data: alertas });
    } catch (error) {
      res.status(500).json({ message: "Error al consultar alertas de stock." });
    }
  },

  // Acción para dispensar la receta del paciente
  dispensarRecetaMedica: async (req, res) => {
    try {
      const { receta_id } = req.params;

      const recetaSurtida = await PharmacyModel.dispenseRecipeTransaction(receta_id);
      
      res.json({
        status: "success",
        message: "Receta dispensada con éxito. Los medicamentos han sido rebajados del stock de farmacia.",
        data: recetaSurtida
      });
    } catch (error) {
      console.error(error);
      // El error.message contendrá las alertas personalizadas que arrojó la transacción (ej: Stock insuficiente)
      res.status(400).json({ message: error.message || "Error al procesar el despacho de la receta." });
    }
  }
};

module.exports = pharmacyController;