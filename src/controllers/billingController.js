const BillingModel = require('../models/billingModel');

const billingController = {
  // Acción para liquidar y generar la cuenta total
  generarFactura: async (req, res) => {
    try {
      const { paciente_id, hospitalizacion_id, consulta_id, porcentaje_seguro } = req.body;

      if (!paciente_id) {
        return res.status(400).json({ message: "El ID del paciente es obligatorio para facturar." });
      }

      const factura = await BillingModel.createInvoiceTransaction(paciente_id, hospitalizacion_id || null, consulta_id || null, porcentaje_seguro || 0);

      res.status(201).json({
        status: "success",
        message: "Cuenta consolidada. Factura generada en estado Pendiente.",
        data: factura
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Error interno al consolidar la facturación." });
    }
  },

  // Acción para ver la factura completa con sus líneas de detalle
  verDetalleFactura: async (req, res) => {
    try {
      const { id } = req.params;
      const facturaCompleta = await BillingModel.getInvoiceWithDetails(id);
      
      if (!facturaCompleta.factura) {
        return res.status(404).json({ message: "Factura no encontrada." });
      }

      res.json({ status: "success", data: facturaCompleta });
    } catch (error) {
      res.status(500).json({ message: "Error al recuperar el detalle de la factura." });
    }
  },

  // Acción para cancelar el despacho de un medicamento desde la caja
  cancelarMedicamentoFacturado: async (req, res) => {
    try {
      const { detalle_id } = req.params;

      const resultado = await BillingModel.cancelMedicineDispatchTransaction(detalle_id);

      res.json({
        status: "success",
        message: "Medicamento cancelado en caja con éxito. Las unidades regresaron al inventario de farmacia.",
        data: resultado
      });
    } catch (error) {
      console.error(error);
      res.status(400).json({ message: error.message || "Error al procesar la cancelación del ítem." });
    }
  }
};

module.exports = billingController;