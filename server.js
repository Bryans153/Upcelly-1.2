/**
 * UPCELLY - Sistema de Carga de Productos para Mercado Libre Ecuador
 * Servidor Principal
 */

require('dotenv').config();
const express = require('express');
const session = require('express-session');
const cors = require('cors');
const path = require('path');
const mysql = require('mysql2/promise');

// Importar rutas
const { router: authRouter, initAuthRoutes } = require('./auth/auth-routes');
const { router: dashboardRouter, initDashboardRoutes } = require('./controllers/dashboard-controller');
const { router: categoryRouter, initCategoryRoutes } = require('./controllers/category-controller');
const { router: productRouter, initProductRoutes } = require('./controllers/product-controller');
const { router: imageRouter, initImageRoutes } = require('./controllers/image-controller');
const { router: bulkRouter, initBulkUploadRoutes } = require('./controllers/bulk-upload-controller');

const app = express();
const PORT = process.env.PORT || 3000;

// ====================================
// MIDDLEWARE
// ====================================

app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: process.env.SESSION_SECRET || 'upcelly-secret-key-2024',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000
  }
}));

// Middleware de autenticación
app.use((req, res, next) => {
  if (!req.session.user) {
    req.session.user = {
      id: 1,
      email: 'admin@upcelly.com',
      name: 'Admin Upcelly'
    };
  }
  req.user = req.session.user;
  next();
});

app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// ====================================
// BASE DE DATOS
// ====================================

let database;

async function connectDatabase() {
  try {
    const pool = mysql.createPool({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'upcelly',
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0
    });

    const connection = await pool.getConnection();
    console.log('✅ Conectado a MySQL');
    connection.release();

    database = {
      query: async (sql, params) => {
        const [rows] = await pool.execute(sql, params);
        return rows;
      },
      pool: pool
    };

    return database;
  } catch (error) {
    console.error('❌ Error conectando a MySQL:', error.message);
    process.exit(1);
  }
}

// ====================================
// RUTAS
// ====================================

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/api', (req, res) => {
  res.json({
    name: 'Upcelly API',
    version: '1.0.0',
    description: 'Sistema de carga de productos para Mercado Libre Ecuador'
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString()
  });
});

// ====================================
// INICIO
// ====================================

async function startServer() {
  try {
    await connectDatabase();

    app.use('/api/auth', initAuthRoutes(database));
    app.use('/api/dashboard', initDashboardRoutes(database));
    app.use('/api/categories', initCategoryRoutes(database));
    app.use('/api/products', initProductRoutes(database));
    app.use('/api/images', initImageRoutes(database));
    app.use('/api/bulk', initBulkUploadRoutes(database));

    app.use((req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ success: false, error: 'Endpoint no encontrado' });
      } else {
        res.status(404).send('Página no encontrada');
      }
    });

    app.use((err, req, res, next) => {
      console.error('Error:', err);
      res.status(500).json({ success: false, error: err.message });
    });

    app.listen(PORT, () => {
      console.clear();
      console.log('╔═══════════════════════════════════════════════╗');
      console.log('║           🚀 UPCELLY - ML ECUADOR              ║');
      console.log('╚═══════════════════════════════════════════════╝');
      console.log('');
      console.log(`🌐 Servidor: http://localhost:${PORT}`);
      console.log(`📊 Dashboard: http://localhost:${PORT}`);
      console.log('');
      console.log('✅ Sistema listo');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    });
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

process.on('unhandledRejection', (error) => console.error('❌ Unhandled:', error));
process.on('SIGTERM', () => process.exit(0));
process.on('SIGINT', () => { console.log('\n⚠️  Cerrando...'); process.exit(0); });

startServer();

const dashboardController = require('./controllers/dashboard-controller');

// ... después de inicializar tu base de datos y app ...

app.get('/api/stats', (req, res) => {
    // Pasamos la instancia de la base de datos al controlador
    dashboardController.getStats(req, res, database);
});

module.exports = app;