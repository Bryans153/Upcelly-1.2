/**
 * UPCELLY - Rutas de Autenticación
 */
const express = require('express');
const router = express.Router();
const oauthHandler = require('./oauth-handler');

/**
 * Función que inicializa las rutas y recibe la base de datos
 * @param {Object} db - Instancia de la base de datos de server.js
 */
function initAuthRoutes(db) {
    
    // Ruta: /api/auth/meli -> Inicia el flujo
    router.get('/meli', (req, res) => {
        try {
            const url = oauthHandler.getAuthUrl();
            res.redirect(url);
        } catch (error) {
            console.error("❌ Error al generar URL de ML:", error.message);
            res.status(500).send("Error al iniciar vinculación");
        }
    });

    // Ruta: /api/auth/callback -> Recibe el código de ngrok
    router.get('/callback', async (req, res) => {
    const { code } = req.query;
    console.log("--> [PROCESANDO] Iniciando intercambio de tokens...");

    try {
        // 1. Intentamos el intercambio
        await oauthHandler.handleCallback(code, db);
        
        console.log("--> [ÉXITO] Tokens guardados. Redirigiendo...");
        
        // 2. Redirección final al localhost
        return res.redirect('http://localhost:3000/#settings?status=success');

    } catch (error) {
        console.error("--> [ERROR] Falló el callback:", error.message);
        
        // Si hay error, lo mostramos en pantalla para que no se quede trabado
        return res.status(500).send(`
            <h1>Error en la conexión con Mercado Libre</h1>
            <p>Detalle: ${error.message}</p>
            <a href="http://localhost:3000/#settings">Volver a intentar</a>
        `);
    }
});

    // Ruta: /api/auth/status -> Verifica si hay conexión activa
    router.get('/status', async (req, res) => {
        try {
            const rows = await db.query('SELECT meli_user_id FROM meli_tokens WHERE user_id = 1 LIMIT 1');
            res.json({ connected: rows.length > 0 });
        } catch (e) {
            res.json({ connected: false });
        }
    });

    // OBLIGATORIO: Retornar el router para que Express pueda usarlo
    return router;
}

// ESTA PARTE ES CRÍTICA: Debe coincidir con el require de server.js
module.exports = { 
    router: router, 
    initAuthRoutes: initAuthRoutes 
};