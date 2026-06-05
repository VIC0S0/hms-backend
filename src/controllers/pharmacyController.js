const pool = require('../config/db');
const { registrarAuditoria } = require('../utils/logger');

const pharmacyController = {
  // GET: Obtener todos los medicamentos para la tabla del censo
  listarMedicamentos: async (req, res) => {
    try {
      const { rows } = await pool.query("SELECT * FROM medicamentos ORDER BY nombre ASC");
      res.json({ status: "success", data: rows });
    } catch (error) {
      res.status(500).json({ message: "Error al leer el almacén." });
    }
  },

  crearMedicamento: async (req, res) => {
    try {
      const { codigo, nombre, stock_minimo, precio_unitario } = req.body;

      // El stock se inserta explícitamente en 0 para obligar a pasar por el flujo ponderado
      const query = `
        INSERT INTO medicamentos (codigo, nombre, stock, stock_minimo, precio_unitario)
        VALUES ($1, $2, 0, $3, $4)
        RETURNING *;
      `;
      
      const { rows } = await pool.query(query, [
        codigo.trim().toUpperCase(), // Normalizamos el SKU a mayúsculas
        nombre.trim(), 
        parseInt(stock_minimo) || 10, 
        parseFloat(precio_unitario)
      ]);

      // 🛡️ BITÁCORA DE AUDITORÍA FORENSE: Rastrear qué farmacéutico creó el fármaco
      await registrarAuditoria(
        req, 
        'INSERT', 
        'medicamentos', 
        rows[0].id, 
        null, 
        rows[0]
      );

      res.json({ 
        status: "success", 
        message: "Medicamento catalogado con éxito en el sistema base.",
        data: rows[0] 
      });

    } catch (error) {
      console.error("❌ Error en crearMedicamento:", error.message);
      // Si el código único (SKU) ya existe, PostgreSQL disparará un error de restricción unique
      res.status(500).json({ 
        message: "El código SKU ya se encuentra registrado o los datos son inválidos." 
      });
    }
  },

  // GET: Obtener proveedores
  listarProveedores: async (req, res) => {
    try {
      const { rows } = await pool.query("SELECT * FROM proveedores ORDER BY nombre ASC");
      res.json({ status: "success", data: rows });
    } catch (error) {
      res.status(500).json({ message: "Error al consultar proveedores." });
    }
  },

  // POST: Crear proveedor al vuelo
  crearProveedor: async (req, res) => {
    try {
      const { nombre, telefono } = req.body;
      const { rows } = await pool.query(
        "INSERT INTO proveedores (nombre, telefono) VALUES ($1, $2) RETURNING *",
        [nombre, telefono]
      );
      await registrarAuditoria(req, 'INSERT', 'proveedores', rows[0].id, null, rows[0]);
      res.json({ status: "success", data: rows[0] });
    } catch (error) {
      res.status(500).json({ message: "El proveedor ya existe o los datos son inválidos." });
    }
  },

  // GET: Traer la cola visual de pacientes con recetas en espera
  listarPacientesConReceta: async (req, res) => {
    try {
      const query = `
        SELECT DISTINCT p.id AS paciente_id, p.nombre, p.apellido, p.documento_identidad, c.id AS consulta_id
        FROM pacientes p
        JOIN consultas c ON c.paciente_id = p.id
        JOIN recetas r ON r.consulta_id = c.id
        WHERE r.estado = 'Pendiente'
        ORDER BY p.apellido ASC;
      `;
      const { rows } = await pool.query(query);
      res.json({ status: "success", data: rows });
    } catch (error) {
      res.status(500).json({ message: "Error al estructurar cola de recetas." });
    }
  },

  // GET: Ver líneas de receta de una consulta específica
  verDetalleRecetaPaciente: async (req, res) => {
    try {
      const { consulta_id } = req.params;
      const query = `
        SELECT r.id AS receta_id, r.cantidad, r.instrucciones, r.estado, m.nombre AS medicamento_nombre, m.id AS medicamento_id, m.stock
        FROM recetas r
        JOIN medicamentos m ON r.medicamento_id = m.id
        WHERE r.consulta_id = $1 AND r.estado = 'Pendiente';
      `;
      const { rows } = await pool.query(query, [consulta_id]);
      res.json({ status: "success", data: rows });
    } catch (error) {
      res.status(500).json({ message: "Error al desglosar receta." });
    }
  },

  // POST: Dispensar línea sin ingresar códigos (Ventanilla automatizada)
  dispensarLineaReceta: async (req, res) => {
    const { id } = req.params; // receta_id
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Consultamos la línea de receta seleccionada
      const resReceta = await client.query("SELECT * FROM recetas WHERE id = $1 FOR UPDATE", [id]);
      if (resReceta.rows.length === 0) return res.status(404).json({ message: "Receta no encontrada." });
      
      const receta = resReceta.rows[0];
      if (receta.estado !== 'Pendiente') return res.status(400).json({ message: "Esta línea ya fue procesada." });

      // Verificamos stock físico en farmacia
      const resMed = await client.query("SELECT stock, nombre FROM medicamentos WHERE id = $1 FOR UPDATE", [receta.medicamento_id]);
      const med = resMed.rows[0];

      if (med.stock < receta.cantidad) {
        throw new Error(`Existencias insuficientes para dispensar: ${med.nombre}. Stock actual: ${med.stock}`);
      }

      // Reducimos existencias y cerramos la receta
      await client.query("UPDATE medicamentos SET stock = stock - $1 WHERE id = $2", [receta.cantidad, receta.medicamento_id]);
      await client.query("UPDATE recetas SET estado = 'Dispensado' WHERE id = $1", [id]);

      await registrarAuditoria(req, 'UPDATE', 'recetas', id, receta, { estado: 'Dispensado', stock_rebajado: receta.cantidad });

      await client.query('COMMIT');
      res.json({ status: "success", message: `Despachado con éxito: ${med.nombre}` });
    } catch (error) {
      await client.query('ROLLBACK');
      res.status(400).json({ message: error.message });
    } finally {
      client.release();
    }
  },

  // PATCH: Reabastecimiento Inteligente (Costo Promedio Ponderado)
  abastecerPonderado: async (req, res) => {
    const { medicamento_id, proveedor_id, cantidad, valor_compra } = req.body;
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const resMed = await client.query("SELECT * FROM medicamentos WHERE id = $1 FOR UPDATE", [medicamento_id]);
      if (resMed.rows.length === 0) return res.status(404).json({ message: "Medicamento inexistente." });

      const med = resMed.rows[0];
      const stockActual = med.stock;
      const precioActual = parseFloat(med.precio_unitario);
      const cantidadNueva = parseInt(cantidad);
      const precioNuevo = parseFloat(valor_compra);

      // 🧮 FÓRMULA DE COSTO PROMEDIO PONDERADO
      let nuevoPrecioPonderado = precioActual;
      if ((stockActual + cantidadNueva) > 0) {
        nuevoPrecioPonderado = ((stockActual * precioActual) + (cantidadNueva * precioNuevo)) / (stockActual + cantidadNueva);
      }

      // Actualizamos stock e inyectamos el precio equilibrado
      const qUpdate = `
        UPDATE medicamentos 
        SET stock = stock + $1, precio_unitario = $2 
        WHERE id = $3 RETURNING *;
      `;
      const resUpdate = await client.query(qUpdate, [cantidadNueva, nuevoPrecioPonderado.toFixed(2), medicamento_id]);

      await registrarAuditoria(req, 'UPDATE', 'medicamentos', medicamento_id, med, resUpdate.rows[0]);

      await client.query('COMMIT');
      res.json({ 
        status: "success", 
        message: `Stock aumentado. Precio unitario ponderado equilibrado a $${nuevoPrecioPonderado.toFixed(2)}` 
      });
    } catch (error) {
      await client.query('ROLLBACK');
      res.status(500).json({ message: "Error al procesar la compra logística." });
    } finally {
      client.release();
    }
  }
};

module.exports = pharmacyController;