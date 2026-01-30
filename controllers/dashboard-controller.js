/**
 * DASHBOARD CONTROLLER - Gestión Integral de Upcelly Ecuador
 */
const axios = require('axios');
const express = require('express');
const router = express.Router();

let database;

function initDashboardRoutes(db) {
  database = db;
  return router;
}

router.get('/', async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ success: false, error: 'No autenticado' });
    }
    const userId = req.user.id;

    // --- 1. DATOS EN TIEMPO REAL (MERCADO LIBRE) ---
    let meliRealTime = { seller_name: 'No vinculado', live_active_products: 0, live_sales: 0 };
    try {
      const [tokenRows] = await database.query(
        'SELECT access_token FROM meli_tokens WHERE user_id = ? LIMIT 1', [userId]
      );
      if (tokenRows && tokenRows.access_token) {
        const token = tokenRows.access_token;
        const meRes = await axios.get('https://api.mercadolibre.com/users/me', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const searchRes = await axios.get(`https://api.mercadolibre.com/users/${meRes.data.id}/items/search?status=active`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        meliRealTime = {
          seller_name: meRes.data.nickname,
          live_active_products: searchRes.data.results.length,
          live_sales: meRes.data.seller_reputation?.transactions?.completed || 0,
          site_id: meRes.data.site_id
        };
      }
    } catch (err) {
      console.error('Error en API ML:', err.message);
    }

    // --- 2. CONSULTAS SQL INTEGRADAS (BD LOCAL) ---

    // A. Estadísticas de Productos (Publicados y Desactivados)
    const [productStats] = await database.query(`
      SELECT 
        COUNT(*) as total_products,
        SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) as published,
        SUM(CASE WHEN status != 'published' THEN 1 ELSE 0 END) as inactive_count,
        SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as drafts,
        SUM(CASE WHEN status = 'paused' THEN 1 ELSE 0 END) as paused,
        SUM(CASE WHEN status = 'published' THEN sold_quantity ELSE 0 END) as total_sales,
        SUM(CASE WHEN status = 'published' THEN available_quantity ELSE 0 END) as total_stock
      FROM products WHERE user_id = ?
    `, [userId]);

    // B. Detector de Fotos
    const [noPhotoStats] = await database.query(`
      SELECT COUNT(*) as sin_foto_count 
      FROM products 
      WHERE user_id = ? AND (thumbnail IS NULL OR thumbnail = '' OR thumbnail = 'sin-foto.jpg')
    `, [userId]);

    // C. Valor de Inventario y Cargas Masivas
    const [inventoryValue] = await database.query(`
      SELECT SUM(price * available_quantity) as total_value, AVG(price) as avg_price
      FROM products WHERE user_id = ? AND status = 'published'
    `, [userId]);

    const [bulkStats] = await database.query(`
      SELECT 
        COUNT(*) as total_uploads, 
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
        SUM(successful_count) as total_published
      FROM bulk_uploads WHERE user_id = ?
    `, [userId]);

    // --- 3. RESPUESTA COMPLETA ---
    res.json({
      success: true,
      data: {
        realTime: meliRealTime,
        sin_fotos: noPhotoStats.sin_foto_count || 0,
        productos_desactivados: productStats.inactive_count || 0,
        summary: {
          products: {
            total: productStats.total_products || 0,
            published: productStats.published || 0,
            drafts: productStats.drafts || 0,
            paused: productStats.paused || 0
          },
          sales: {
            total: productStats.total_sales || 0,
            total_stock: productStats.total_stock || 0
          },
          inventory: {
            total_value: parseFloat(inventoryValue.total_value || 0),
            avg_price: parseFloat(inventoryValue.avg_price || 0)
          },
          bulk_uploads: {
            total: bulkStats.total_uploads || 0,
            completed: bulkStats.completed || 0,
            total_published: bulkStats.total_published || 0
          }
        },
        recentProducts: await getRecentProducts(userId),
        topProducts: await getTopProducts(userId),
        recentActivity: await getRecentActivity(userId),
        salesByMonth: await getSalesByMonth(userId)
      }
    });

  } catch (error) {
    console.error('Error en /dashboard:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Funciones de apoyo (queries secundarias)
async function getRecentProducts(userId) {
    return await database.query('SELECT * FROM products WHERE user_id = ? ORDER BY created_at DESC LIMIT 10', [userId]);
}
async function getTopProducts(userId) {
    return await database.query('SELECT title, sold_quantity, price, thumbnail FROM products WHERE user_id = ? AND status = "published" AND sold_quantity > 0 ORDER BY sold_quantity DESC LIMIT 5', [userId]);
}
async function getRecentActivity(userId) {
    return await database.query('SELECT action, meli_item_id, success, created_at FROM publication_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 20', [userId]);
}
async function getSalesByMonth(userId) {
    return await database.query("SELECT DATE_FORMAT(published_at, '%Y-%m') as month, SUM(sold_quantity) as total_sales FROM products WHERE user_id = ? AND published_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH) GROUP BY month ORDER BY month DESC", [userId]);
}

module.exports = { router, initDashboardRoutes };