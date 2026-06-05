const HospitalizationModel = require('../models/hospitalizationModel');
const pool = require('../config/db');
const { registrarAuditoria } = require('../utils/logger');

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

const hospitalizationInfrastructure = {
  // 1. POST: Crear una nueva zona médica (UCI, Urgencias, etc.)
  crearZona: async (req, res) => {
    try {
      const { nombre } = req.body;
      const { rows } = await pool.query(
        "INSERT INTO zonas (nombre) VALUES ($1) RETURNING *",
        [nombre.trim()]
      );

      await registrarAuditoria(req, 'INSERT', 'zonas', String(rows[0].id), null, rows[0]);
      res.status(201).json({ status: "success", message: `Zona "${nombre}" registrada.`, data: rows[0] });
    } catch (error) {
      res.status(400).json({ message: "La zona ya existe o los datos son inválidos." });
    }
  },

  // 2. POST: Crear una habitación vinculada a una zona
  crearHabitacion: async (req, res) => {
    try {
      const { zona_id, numero_habitacion } = req.body;
      const { rows } = await pool.query(
        "INSERT INTO habitaciones (zona_id, numero_habitacion) VALUES ($1, $2) RETURNING *",
        [parseInt(zona_id), numero_habitacion.trim()]
      );

      await registrarAuditoria(req, 'INSERT', 'habitaciones', rows[0].id, null, rows[0]);
      res.status(201).json({ status: "success", message: `Habitación ${numero_habitacion} creada.`, data: rows[0] });
    } catch (error) {
      res.status(400).json({ message: "El número de habitación ya existe en esta zona." });
    }
  },

  // 3. POST: Crear una cama vinculada a una habitación
  crearCama: async (req, res) => {
    try {
      const { habitacion_id, numero_cama } = req.body;
      const { rows } = await pool.query(
        "INSERT INTO camas (habitacion_id, numero_cama, estado) VALUES ($1, $2, 'Disponible') RETURNING *",
        [habitacion_id, numero_cama.trim()]
      );

      await registrarAuditoria(req, 'INSERT', 'camas', rows[0].id, null, rows[0]);
      res.status(201).json({ status: "success", message: `Cama ${numero_cama} dada de alta en estado Disponible.`, data: rows[0] });
    } catch (error) {
      res.status(400).json({ message: "El número de cama ya existe en esta habitación." });
    }
  },

  // 4. GET: Auxiliar para listar zonas en los combos del Frontend
  obtenerZonas: async (req, res) => {
    try {
      const { rows } = await pool.query("SELECT * FROM zonas ORDER BY nombre ASC");
      res.json({ status: "success", data: rows });
    } catch (error) {
      res.status(500).json({ message: "Error al leer zonas." });
    }
  },

  // 5. GET: Auxiliar para listar habitaciones en los combos del Frontend
  obtenerHabitaciones: async (req, res) => {
    try {
      const { rows } = await pool.query(`
        SELECT h.id, h.numero_habitacion, z.nombre AS zona_nombre 
        FROM habitaciones h 
        JOIN zonas z ON h.zona_id = z.id 
        ORDER BY z.nombre ASC, h.numero_habitacion ASC
      `);
      res.json({ status: "success", data: rows });
    } catch (error) {
      res.status(500).json({ message: "Error al leer habitaciones." });
    }
  }
};

const hospitalizationEgresos = {
  // 1. GET: Listar todos los pacientes que ocupan una cama actualmente
  listarHospitalizados: async (req, res) => {
    try {
      const query = `
        SELECT h.id AS hospitalizacion_id, h.paciente_id, p.nombre, p.apellido, p.documento_identidad,
               c.id AS cama_id, c.numero_cama, hab.numero_habitacion, z.nombre AS zona_nombre
        FROM hospitalizaciones h
        JOIN pacientes p ON h.paciente_id = p.id
        JOIN camas c ON h.cama_id = c.id
        JOIN habitaciones hab ON c.habitacion_id = hab.id
        JOIN zonas z ON hab.zona_id = z.id
        WHERE c.estado = 'Ocupada' -- 🚀 Solo jalamos camas activamente habitadas
        ORDER BY z.nombre ASC, hab.numero_habitacion ASC;
      `;
      const { rows } = await pool.query(query);
      res.json({ status: "success", data: rows });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Error al mapear la lista de pabellón." });
    }
  },

  // 2. PATCH: Ejecutar el Alta Médica (Transaccional)
  // Reemplaza esta acción exacta dentro de tu hospitalizationController.js en el Backend
  darAltaPaciente: async (req, res) => {
    const { id } = req.params; // hospitalizacion_id
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Verificamos que la hospitalización exista y recuperamos su cama target
      const resHosp = await client.query(
        "SELECT cama_id, paciente_id FROM hospitalizaciones WHERE id = $1", 
        [id]
      );
      
      if (resHosp.rows.length === 0) {
        return res.status(404).json({ message: "El registro de hospitalización no existe." });
      }
      
      const { cama_id, paciente_id } = resHosp.rows[0];

      // A) Liberamos la cama físicamente cambiándola a Disponible
      await client.query("UPDATE camas SET estado = 'Disponible' WHERE id = $1", [cama_id]);

      // B) 🚀 CORRECCIÓN CRÍTICA: Cambiamos a 'Alta Medica' (alineado al CHECK) y registramos la fecha_alta
      await client.query(
        `UPDATE hospitalizaciones 
         SET estado = 'Alta Medica', fecha_alta = NOW() 
         WHERE id = $1`, 
        [id]
      );

      // 🛡️ BITÁCORA DE AUDITORÍA FORENSE: Rastrear qué médico firmó la salida del ciudadano
      const { registrarAuditoria } = require('../utils/logger');
      await registrarAuditoria(
        req, 
        'UPDATE', 
        'hospitalizaciones', 
        id, 
        { cama_id, estado: 'Activo' }, 
        { estado: 'Alta Medica', cama_liberada: cama_id, paciente_id }
      );

      await client.query('COMMIT');
      res.json({ status: "success", message: "🩺 Alta médica firmada con éxito. Cama reincorporada al censo libre." });

    } catch (error) {
      await client.query('ROLLBACK');
      console.error("❌ Error en darAltaPaciente:", error.message);
      res.status(500).json({ message: "Error interno al procesar el egreso hospitalario." });
    } finally {
      client.release();
    }
  }
};

module.exports = { ...hospitalizationController, ...hospitalizationInfrastructure, ...hospitalizationEgresos };