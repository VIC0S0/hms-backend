const BillingModel = require('../models/billingModel');
const pool = require('../config/db'); // <-- ¡Esta es la línea que faltaba para definir 'pool'!
const { registrarAuditoria } = require('../utils/logger');

const billingController = {
  listarPendientesCaja: async (req, res) => {
    try {
      const pendientes = await BillingModel.getPacientesPendientes();
      res.json({ status: "success", data: pendientes });
    } catch (error) {
      // 🚀 Ahora la terminal te dirá con precisión quirúrgica qué falló
      console.error("❌ Error interno en listarPendientesCaja:", error.message);
      res.status(500).json({ message: "Error al recuperar la lista de caja." });
    }
  },
  // Acción para liquidar y generar la cuenta total
  generarFactura: async (req, res) => {
  const { paciente_id, consulta_id, hospitalizacion_id, porcentaje_seguro } = req.body;

  // Usamos una conexión transaccional robusta para evitar datos huérfanos
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // =========================================================================
    // 1. CÁLCULO DINÁMICO DE CARGOS Y CONCEPTOS CLÍNICOS
    // =========================================================================
    let subtotalCalculado = 0;
    const detallesAInsertar = [];

    // Fila A: Tarifación plana por la Consulta Médica ($50.00)
    if (consulta_id) {
      detallesAInsertar.push({
        concepto: 'Atención por Consulta Médica General',
        cantidad: 1,
        precio_unitario: 50.00,
        referencia_id: consulta_id
      });
      subtotalCalculado += 50.00;

      // Fila B: Cruzar y buscar los Medicamentos efectivamente DISPENSADOS en farmacia para esta consulta
      const resMeds = await client.query(
        `SELECT r.id AS receta_id, m.nombre, r.cantidad, m.precio_unitario 
         FROM recetas r 
         JOIN medicamentos m ON r.medicamento_id = m.id 
         WHERE r.consulta_id = $1 AND r.estado = 'Dispensado'`,
        [consulta_id]
      );

      for (const med of resMeds.rows) {
        const totalMed = parseInt(med.cantidad) * parseFloat(med.precio_unitario);
        detallesAInsertar.push({
          concepto: `Medicamento: ${med.nombre}`,
          cantidad: parseInt(med.cantidad),
          precio_unitario: parseFloat(med.precio_unitario),
          referencia_id: med.receta_id
        });
        subtotalCalculado += totalMed;
      }
    }

    // Fila C: Tarifación plana por Estancia Hospitalaria ($120.00 por día)
    if (hospitalizacion_id) {
      detallesAInsertar.push({
        concepto: 'Estancia hospitalaria - 1 día(s) en cama',
        cantidad: 1,
        precio_unitario: 120.00,
        referencia_id: hospitalizacion_id
      });
      subtotalCalculado += 120.00;
    }

    // Matemática Financiera de Copagos
    const porcSeguro = parseFloat(porcentaje_seguro) || 0;
    const descuentoCalculado = subtotalCalculado * (porcSeguro / 100);
    const totalNetoCalculado = subtotalCalculado - descuentoCalculado;

    // =========================================================================
    // 2. ESCUDO DE IDEMPOTENCIA (REUTILIZAR O CREAR FACTURA CABECERA)
    // =========================================================================
    const facturaExistente = await client.query(
      "SELECT id FROM facturas WHERE paciente_id = $1 AND estado = 'Pending' OR (paciente_id = $1 AND estado = 'Pendiente') LIMIT 1",
      [paciente_id]
    );

    let facturaId;

    if (facturaExistente.rows.length > 0) {
      facturaId = facturaExistente.rows[0].id;
      
      // Limpiamos los factura_detalles obsoletos para re-inyectar el nuevo cálculo sin duplicar líneas
      await client.query("DELETE FROM factura_detalles WHERE factura_id = $1", [facturaId]);
      
      // 🚀 CORRECCIÓN CRÍTICA: Quitamos 'porcentaje_seguro' de la consulta SQL para alinearnos a tu base de datos
      await client.query(
        "UPDATE facturas SET subtotal = $1, descuento_seguro = $2, total_pagar = $3 WHERE id = $4",
        [subtotalCalculado, descuentoCalculado, totalNetoCalculado, facturaId]
      );
    } else {
      // Si el paciente entra por primera vez, hacemos el INSERT limpio
      const nuevaFactura = await client.query(
        `INSERT INTO facturas (paciente_id, subtotal, descuento_seguro, total_pagar, estado) 
         VALUES ($1, $2, $3, $4, 'Pendiente') RETURNING id`,
        [paciente_id, subtotalCalculado, descuentoCalculado, totalNetoCalculado]
      );
      facturaId = nuevaFactura.rows[0].id;
    }

    // =========================================================================
    // 3. INSERCIÓN MASIVA EN FACTURA_DETALLES
    // =========================================================================
    // 🚀 CORRECCIÓN CRÍTICA 2: Omitimos por completo el campo total_concepto por ser GENERATED ALWAYS
    const qInsertDetalle = `
      INSERT INTO factura_detalles (factura_id, concepto, cantidad, precio_unitario, referencia_id)
      VALUES ($1, $2, $3, $4, $5);
    `;

    for (const det of detallesAInsertar) {
      await client.query(qInsertDetalle, [
        facturaId,
        det.concepto,
        det.cantidad,
        det.precio_unitario,
        det.referencia_id
      ]);
    }

    // =========================================================================
    // 4. BITÁCORA DE AUDITORÍA FORENSE AUTOMÁTICA
    // =========================================================================
    const { registrarAuditoria } = require('../utils/logger');
    await registrarAuditoria(
      req,
      'INSERT',
      'facturas',
      facturaId,
      null,
      { info: "Estructuración analítica de cuenta de caja", subtotal: subtotalCalculado, total: totalNetoCalculado, seguro_aplicado: porcSeguro }
    );

    await client.query('COMMIT');
    res.json({ status: "success", data: { id: facturaId } });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("❌ Error interno crítico en generarFactura:", error.message);
    res.status(500).json({ message: "Error interno al procesar la liquidación contable." });
  } finally {
    client.release();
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
  },

  // 👇 NUEVA ACCIÓN: Procesar la transacción de pago
  procesarPago: async (req, res) => {
    try {
      const { id } = req.params;
      const facturaPagada = await BillingModel.marcarComoPagada(id);
      
      if (!facturaPagada) {
        return res.status(404).json({ message: "La factura solicitada no existe." });
      }

      res.json({ 
        status: "success", 
        message: "💰 Cobro procesado con éxito. Cuenta liquidada e inmutable.",
        data: facturaPagada 
      });
    } catch (error) {
      res.status(500).json({ message: "Error interno al registrar el pago." });
    }
  }

};

module.exports = billingController;