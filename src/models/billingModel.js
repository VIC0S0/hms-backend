const pool = require('../config/db');

const BillingModel = {
  // 1. TRANSACCIÓN: Consolidar gastos y generar la factura inicial
  createInvoiceTransaction: async (paciente_id, hospitalizacion_id, consulta_id, porcentaje_seguro) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Definimos tarifas estándar del hospital (fijas para mantener el sistema ligero)
      const COSTO_CONSULTA = 50.00;
      const COSTO_DIA_CAMA = 120.00;

      let subtotal = 0.00;
      const detallesAInsertar = [];

      // A. Si hubo consulta, la sumamos al detalle
      if (consulta_id) {
        subtotal += COSTO_CONSULTA;
        detallesAInsertar.push({
          concepto: 'Atención por Consulta Médica General',
          cantidad: 1,
          precio_unitario: COSTO_CONSULTA,
          referencia_id: consulta_id
        });
      }

      // B. Si estuvo hospitalizado, calculamos los días y el costo
      if (hospitalizacion_id) {
        const hospResult = await client.query(
          `SELECT dias_estancia FROM hospitalizaciones WHERE id = $1`, 
          [hospitalizacion_id]
        );
        if (hospResult.rows.length > 0) {
          // Si el paciente lleva menos de un día, cobramos mínimo 1 día
          const dias = hospResult.rows[0].dias_estancia <= 0 ? 1 : hospResult.rows[0].dias_estancia;
          const costoCamaTotal = dias * COSTO_DIA_CAMA;
          subtotal += costoCamaTotal;
          detallesAInsertar.push({
            concepto: `Estancia hospitalaria - ${dias} día(s) en cama`,
            cantidad: dias,
            precio_unitario: COSTO_DIA_CAMA,
            referencia_id: hospitalizacion_id
          });
        }
      }

      // C. Buscamos medicamentos dispensados (surtidos por farmacia) vinculados a la consulta
      if (consulta_id) {
        const medsResult = await client.query(`
          SELECT r.id AS receta_id, r.cantidad, m.nombre, m.precio_unitario, m.id AS medicamento_id
          FROM recetas r
          JOIN medicamentos m ON r.medicamento_id = m.id
          WHERE r.consulta_id = $1 AND r.estado = 'Dispensado';
        `, [consulta_id]);

        for (const receta of medsResult.rows) {
          const totalMed = receta.cantidad * parseFloat(receta.precio_unitario);
          subtotal += totalMed;
          detallesAInsertar.push({
            concepto: `Medicamento: ${receta.nombre}`,
            cantidad: receta.cantidad,
            precio_unitario: receta.precio_unitario,
            referencia_id: receta.receta_id // Guardamos el ID de la receta para posibles cancelaciones
          });
        }
      }

      // D. Calcular descuentos del Seguro Médico (Copago)
      const factorDescuento = (porcentaje_seguro || 0) / 100;
      const descuento_seguro = subtotal * factorDescuento;
      const total_pagar = subtotal - descuento_seguro;

      // E. Crear la cabecera de la factura
      const insertFacturaQuery = `
        INSERT INTO facturas (paciente_id, subtotal, descuento_seguro, total_pagar, estado)
        VALUES ($1, $2, $3, $4, 'Pendiente')
        RETURNING *;
      `;
      const facturaRes = await client.query(insertFacturaQuery, [paciente_id, subtotal, descuento_seguro, total_pagar]);
      const nuevaFactura = facturaRes.rows[0];

      // F. Insertar todos los conceptos en los detalles de la factura
      const insertDetalleQuery = `
        INSERT INTO factura_detalles (factura_id, concepto, cantidad, precio_unitario, referencia_id)
        VALUES ($1, $2, $3, $4, $5);
      `;
      for (const detalle of detallesAInsertar) {
        await client.query(insertDetalleQuery, [nuevaFactura.id, detalle.concepto, detalle.cantidad, detalle.precio_unitario, detalle.referencia_id]);
      }

      await client.query('COMMIT');
      return nuevaFactura;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },

  // 2. TRANSACCIÓN: Cancelar despacho de medicamento desde caja (Revertir Stock)
  cancelMedicineDispatchTransaction: async (detalle_id) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // A. Obtener el detalle de la factura y verificar que corresponda a un medicamento
      const detalleResult = await client.query(`
        SELECT fd.*, f.estado AS factura_estado, f.id AS f_id
        FROM factura_detalles fd
        JOIN facturas f ON fd.factura_id = f.id
        WHERE fd.id = $1 FOR UPDATE;
      `, [detalle_id]);

      if (detalleResult.rows.length === 0) throw new Error("Detalle de factura no encontrado.");
      const detalle = detalleResult.rows[0];

      if (detalle.factura_estado !== 'Pendiente') {
        throw new Error("No se pueden alterar los ítems de una factura que ya ha sido Pagada.");
      }

      // Verificamos si la referencia corresponde a una receta válida
      const recetaResult = await client.query(
        `SELECT medicamento_id, cantidad, estado FROM recetas WHERE id = $1`, 
        [detalle.referencia_id]
      );
      if (recetaResult.rows.length === 0) throw new Error("Este concepto de factura no está asociado a un despacho cancelable.");
      const receta = recetaResult.rows[0];

      if (receta.estado !== 'Dispensado') throw new Error("La receta asociada no se encuentra en estado Dispensado.");

      // B. Devolver el stock automáticamente a la tabla medicamentos
      await client.query(`
        UPDATE medicamentos 
        SET stock = stock + $1 
        WHERE id = $2;
      `, [receta.cantidad, receta.medicamento_id]);

      // C. Cambiar el estado de la receta a 'Cancelado'
      await client.query(
        `UPDATE recetas SET estado = 'Cancelado' WHERE id = $1`,
        [detalle.referencia_id]
      );

      // D. Restar el valor del ítem del subtotal y total de la factura
      const totalItem = parseFloat(detalle.total_concepto);
      await client.query(`
        UPDATE facturas 
        SET 
          subtotal = subtotal - $1,
          total_pagar = total_pagar - $1
        WHERE id = $2;
      `, [totalItem, detalle.f_id]);

      // E. Eliminar la línea de detalle de la factura
      await client.query(`DELETE FROM factura_detalles WHERE id = $1`, [detalle_id]);

      await client.query('COMMIT');
      return { factura_id: detalle.f_id, mensaje: "Ítem cancelado y stock reabastecido en farmacia." };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },

  // 3. Obtener una factura con todos sus detalles (Para imprimir o mostrar en caja)
  getInvoiceWithDetails: async (factura_id) => {
    const header = await pool.query(`
      SELECT f.*, p.nombre, p.apellido, p.documento_identidad 
      FROM facturas f
      JOIN pacientes p ON f.paciente_id = p.id
      WHERE f.id = $1;
    `, [factura_id]);

    const details = await pool.query(`
      SELECT id, concepto, cantidad, precio_unitario, total_concepto 
      FROM factura_detalles 
      WHERE factura_id = $1;
    `, [factura_id]);

    return {
      factura: header.rows[0],
      detalles: details.rows
    };
  },

  // Reemplaza esta función en tu src/models/billingModel.js del Backend
  // Reemplaza esta función exacta en src/models/billingModel.js del Backend
  getPacientesPendientes: async () => {
    const query = `
      SELECT p.id AS paciente_id, p.nombre, p.apellido, p.documento_identidad,
             -- Jalamos el ID de su consulta médica
             (SELECT id FROM consultas WHERE paciente_id = p.id LIMIT 1) AS consulta_id,
             
             -- Solo jalamos el ID de hospitalización si ya cuenta con el alta oficial firmada por el doctor
             (SELECT id FROM hospitalizaciones WHERE paciente_id = p.id AND estado = 'Alta Medica' ORDER BY fecha_ingreso DESC LIMIT 1) AS hospitalizacion_id
      FROM pacientes p
      WHERE p.estado = 'Activo'
      
        -- 🛡️ ESCUDO DE EXCLUSIÓN CLÍNICA: Ocultar de la caja si el paciente está actualmente internado en planta
        AND p.id NOT IN (
          SELECT paciente_id FROM hospitalizaciones WHERE estado = 'Activo'
        )
        
        -- Ocultar pacientes cuyas facturas ya fueron saldadas y liquidadas en efectivo
        AND p.id NOT IN (
          SELECT paciente_id FROM facturas WHERE estado = 'Pagada'
        )
      ORDER BY p.apellido ASC
      LIMIT 10;
    `;
    const { rows } = await pool.query(query);
    return rows;
  },

  marcarComoPagada: async (id) => {
    const query = `
      UPDATE facturas 
      SET estado = 'Pagada' -- 🚀 Quitamos updated_at para evitar el colapso de columnas inexistentes
      WHERE id = $1 
      RETURNING *;
    `;
    const { rows } = await pool.query(query, [id]);
    return rows[0];
  }
};

module.exports = BillingModel;