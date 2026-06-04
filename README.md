# 🏥 Hospital San José - HMS Backend API

Este es el núcleo transaccional del Sistema de Gestión Hospitalaria (HMS). Una API RESTful de alto rendimiento diseñada bajo una arquitectura modular y segura, encargada de blindar los flujos clínicos, logísticos y financieros del hospital en tiempo real.

---

## 🚀 Tecnologías Utilizadas

El backend fue construido seleccionando un ecosistema de herramientas ágiles, ligeras y con alta capacidad de concurrencia:

*   **Node.js & Express.js:** Motor de ejecución y framework principal para el levantamiento del servidor HTTP y enrutamiento modular.
*   **PostgreSQL:** Motor de base de datos relacional para garantizar la integridad referencial y el cumplimiento estricto de propiedades ACID mediante transacciones complejas.
*   **Neon.tech:** Plataforma *Serverless* en la nube para el alojamiento y escalado inmediato de la base de datos PostgreSQL.
*   **JSON Web Tokens (JWT):** Mecanismo de autenticación sin estado (*stateless*) para el manejo seguro de sesiones clínicas en el navegador.
*   **Bcrypt.js:** Algoritmo de hash adaptativo para la encriptación irreversible de contraseñas en la base de datos.
*   **Dotenv & CORS:** Gestión segura de variables de entorno y control de acceso cruzado de origen con el frontend.

---

## 1.🛠️ Configuración e Instalación Rápidas

**Clonar el repositorio e instalar dependencias:**
```bash
   cd hms-backend
   npm install
```

## 2. Configurar variables de entorno (.env):
**Crea un archivo .env en la raíz del proyecto con la siguiente estructura:**

```bash
   PORT=5000
   DATABASE_URL=tu_cadena_de_conexion_de_neon_tech
   JWT_SECRET=tu_clave_secreta_ultra_segura
```

## 3. Correr migraciones de base de datos:
**Asegúrate de ejecutar los scripts de migración correspondientes para asentar las tablas físicas en Neon:**

```bash
   node src/create-billing-tables.js
   node src/create-audit-table.js
   npm run dev
```

## 🛣️ Mapa de Endpoints (Rutas de la API)
**Todas las rutas del sistema operan bajo el prefijo general /api.**

## 🔐 1. Autenticación, Usuarios y RBAC
**Control de accesos restringidos por Roles de Usuario (Administrador, Médico, Recepcionista, Farmacéutico).**

POST /api/login - Público | Autentica credenciales y devuelve el Token JWT con el rol asignado.

GET /api/usuarios - Privado (Admin) | Lista a todo el personal clínico y administrativo.

POST /api/usuarios - Privado (Admin) | Da de alta un nuevo empleado con credenciales encriptadas.

PATCH /api/usuarios/:id/desactivar - Privado (Admin) | Borrado lógico de un empleado (is_active = false).

PATCH /api/usuarios/:id/restablecer-clave - Privado (Admin) | Resetea contraseñas a la clave genérica Temporal2026*.

GET /api/medicos - Privado (Todos) | Lista simplificada de doctores activos para selectores de citas en el frontend.

## 🗂️ 2. Pacientes y Agenda (Flujo de Recepción)

POST /api/pacientes - Privado | Crea la ficha médica inicial de un paciente en el hospital.

GET /api/pacientes - Privado | Lista todos los pacientes en estado clínico activo.

PATCH /api/pacientes/:id/desactivar - Privado | Borrado lógico de un paciente (estado = 'Inactivo').

POST /api/citas - Privado | Agenda un cupo médico validando intervalos de 30 minutos, fechas futuras (T+1) y disponibilidad horaria del doctor.

GET /api/citas/mis-citas - Privado | Extrae la agenda de citas pendientes correspondientes al médico autenticado.

## 🩺 3. Consulta Médica (Flujo del Médico)
POST /api/consultas - Privado | [Transaccional] Registra la evolución (Anamnesis, CIE-10, Tratamiento) cerrando la HCE de forma inmutable y completando la cita en un solo paso.

POST /api/consultas/:consulta_id/hospitalizar - Privado | Emite una orden de internamiento urgente enviando al paciente a la cola de triage.

## 🛏️ 4. Censo de Hospitalización y Camas
GET /api/hospitalizacion/espera - Privado | Muestra la lista de espera priorizada automáticamente por gravedad y orden de llegada.

GET /api/hospitalizacion/camas-libres - Privado | Escanea la infraestructura física listando las camas en estado 'Disponible'.

POST /api/hospitalizacion/ingreso - Privado | [Transaccional] Une al paciente con una cama libre, actualiza la cama a 'Ocupada' y lo remueve de la lista de espera.

PATCH /api/hospitalizacion/:id/alta - Privado | [Transaccional] Firma el alta médica, calcula días de estancia y libera la cama física.

## 💊 5. Inventario y Logística de Farmacia
POST /api/farmacia/medicamentos - Privado | Añade un nuevo fármaco al catálogo general fijando su precio y stock de resguardo.

PATCH /api/farmacia/medicamentos/:id/abastecer - Privado | Suma stock físico al inventario tras compras del hospital.

GET /api/farmacia/alertas-stock - Privado | Alertas en tiempo real de medicamentos agotados o en stock mínimo (stock <= stock_minimo).

POST /api/farmacia/recetas/:receta_id/dispensar - Privado | [Transaccional] Bloquea la fila del fármaco, valida stock, rebaja las existencias y cierra la receta médica.

## 💵 6. Liquidación de Caja y Facturación
POST /api/facturacion/generar - Privado | [Transaccional] Consolida dinámicamente costos de consultas, días de cama consumidos y recetas surtidas aplicando copagos de seguros médicos.

GET /api/facturacion/:id - Privado | Recupera la cabecera contable y el desglose línea por línea de conceptos cobrados.

DELETE /api/facturacion/detalles/:detalle_id/cancelar-despacho - Privado | [Transaccional] Remueve un fármaco de una factura pendiente, recalcula subtotales y regresa automáticamente las unidades físicas al almacén de farmacia.

## 📊 7. Bitácora de Auditoría Global
GET /api/auditoria/logs - Privado (Admin) | Historial forense cronológico de operaciones CRUD sobre tablas clave, guardando estados de datos anteriores y nuevos usando el formato optimizado JSONB de PostgreSQL.

## 🛡️ Principio de Seguridad
Toda ruta clasificada como Privada requiere obligatoriamente la inyección del encabezado HTTP de autorización Bearer Token:
Authorization: Bearer <JWT_TOKEN_GENERADO>