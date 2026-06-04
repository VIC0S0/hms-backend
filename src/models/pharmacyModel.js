const pool = require('../config/db');

const PharmacyModel = {
  // 1. Crear un nuevo medicamento en el catálogo
  createMedicine: async (codigo, nombre, stock, stock_minimo, precio_unitario) => {
    const query = `
      INSERT INTO medicamentos (codigo, nombre, stock, stock_minimo, precio_unitario)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *;
    `;
    const values = [codigo, nombre, stock, stock_minimo, precio_unitario];
    const { rows } = await pool.query(query, values);
    return rows[0];
  },

  // 2. Registrar una compra (Suma stock al inventario)
  addStock: async (id, cantidad) => {
    const query = `
      UPDATE medicamentos 
      SET stock = stock + $1 
      WHERE id = $2 AND is_active = true
      RETURNING *;
    `;
    const { rows } = await pool.query(query, [cantidad, id]);
    return rows[0];
  },

  // 3. Alertas de Stock Mínimo (Para el Dashboard del Farmacéutico)
  getLowStockAlerts: async () => {
    const query = `
      SELECT id, codigo, nombre, stock, stock_minimo 
      FROM medicamentos 
      WHERE stock <= stock_minimo AND is_active = true
      ORDER BY stock ASC;
    `;
    const { rows } = await pool.query(query);
    return rows;
  },

  // 4. TRANSACCIÓN: Dispensar la receta (Verifica stock, resta inventario y cierra receta)
  dispenseRecipeTransaction: async (receta_id) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // A. Obtener los detalles de la receta y el stock actual del medicamento
      const recipeQuery = `
        SELECT r.id AS receta_id, r.cantidad, r.estado, m.id AS medicamento_id, m.stock, m.nombre
        FROM recetas r
        JOIN medicamentos m ON r.medicamento_id = m.id
        WHERE r.id = $1 FOR UPDATE; -- 'FOR UPDATE' bloquea la fila temporalmente para evitar que otro usuario altere el stock al mismo tiempo
      `;
      const recipeResult = await client.query(recipeQuery, [receta_id]);
      
      if (recipeResult.rows.length === 0) {
        throw new Error("Receta no encontrada.");
      }

      const receta = recipeResult.rows[0];

      // Validar si la receta ya fue surtida antes
      if (receta.estado !== 'Pendiente') {
        throw new Error(`Esta receta ya no se puede dispensar. Estado actual: ${receta.estado}`);
      }

      // Validar si el hospital tiene suficiente stock físico
      if (receta.stock < receta.cantidad) {
        throw new Error(`Stock insuficiente para ${receta.nombre}. Requerido: ${receta.cantidad}, Disponible: ${receta.stock}`);
      }

      // B. Restar la cantidad del stock del medicamento
      await client.query(
        `UPDATE medicamentos SET stock = stock - $1 WHERE id = $2`,
        [receta.cantidad, receta.medicamento_id]
      );

      // C. Cambiar el estado de la receta a 'Dispensado'
      const updateRecipe = `
        UPDATE recetas 
        SET estado = 'Dispensado' 
        WHERE id = $1 
        RETURNING *;
      `;
      const { rows } = await client.query(updateRecipe, [receta_id]);

      await client.query('COMMIT');
      return rows[0];

    } catch (error) {
      await client.query('ROLLBACK');
      throw error; // Lanzamos el error con su respectivo mensaje
    } finally {
      client.release();
    }
  }
};

module.exports = PharmacyModel;