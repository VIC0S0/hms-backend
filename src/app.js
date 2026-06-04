const express = require('express');
const cors = require('cors');
require('dotenv').config();

const pool = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');
const consultationRoutes = require('./routes/consultationRoutes');
const hospitalizationRoutes = require('./routes/hospitalizationRoutes');
const pharmacyRoutes = require('./routes/pharmacyRoutes');
const billingRoutes = require('./routes/billingRoutes');
// 1. Importamos las rutas de auditoría
const auditRoutes = require('./routes/auditRoutes');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api', authRoutes);
app.use('/api', userRoutes);
app.use('/api', appointmentRoutes);
app.use('/api', consultationRoutes);
app.use('/api', hospitalizationRoutes);
app.use('/api', pharmacyRoutes);
app.use('/api', billingRoutes);
// 2. Vinculamos las rutas de auditoría
app.use('/api', auditRoutes);

app.get('/', (req, res) => {
  res.json({ status: "success", message: "Servidor HMS operando al 100%." });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 Servidor backend corriendo con éxito en http://localhost:${PORT}`);
});