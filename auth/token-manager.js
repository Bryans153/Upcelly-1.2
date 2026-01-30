const axios = require('axios');

const tokenManager = {
    // 1. TU LÓGICA ORIGINAL (Mantenida intacta)
    saveTokens: async (db, data) => {
        const { access_token, refresh_token, user_id, expires_in } = data;
        const expiresAt = new Date(Date.now() + expires_in * 1000);

        console.log("   [DB] 💾 Intentando ejecutar INSERT/UPDATE...");

        const sql = `
            INSERT INTO meli_tokens (user_id, meli_user_id, access_token, refresh_token, expires_at, meli_site_id)
            VALUES (1, ?, ?, ?, ?, 'MEC')
            ON DUPLICATE KEY UPDATE 
                access_token = VALUES(access_token),
                refresh_token = VALUES(refresh_token),
                expires_at = VALUES(expires_at),
                updated_at = CURRENT_TIMESTAMP
        `;

        try {
            const result = await db.query(sql, [user_id.toString(), access_token, refresh_token, expiresAt]);
            console.log("   [DB] ✅ Datos guardados correctamente en MySQL.");
            return result;
        } catch (dbError) {
            console.error("   [DB] ❌ Error en la consulta SQL:", dbError.message);
            throw dbError;
        }
    },

    // 2. NUEVA FUNCIÓN: Refresco automático de llaves
    refreshMeliToken: async (db, userId = 1) => {
        try {
            console.log(`   [Auth] 🔄 Iniciando refresco de token para usuario local: ${userId}`);

            // Buscamos el refresh_token actual
            const [rows] = await db.query(
                'SELECT refresh_token, meli_user_id FROM meli_tokens WHERE user_id = ?', 
                [userId]
            );

            if (!rows || rows.length === 0) throw new Error("No se encontró un refresh_token en la base de datos.");

            const currentRefreshToken = rows[0].refresh_token;
            const meliUserId = rows[0].meli_user_id;

            // Petición a Mercado Libre
            const response = await axios.post('https://api.mercadolibre.com/oauth/token', null, {
                params: {
                    grant_type: 'refresh_token',
                    client_id: process.env.MELI_CLIENT_ID,
                    client_secret: process.env.MELI_CLIENT_SECRET,
                    refresh_token: currentRefreshToken
                }
            });

            const { access_token, refresh_token, expires_in } = response.data;

            // REUTILIZAMOS tu función saveTokens para actualizar la BD
            await tokenManager.saveTokens(db, {
                access_token,
                refresh_token,
                user_id: meliUserId, // Usamos el ID de Meli que ya teníamos
                expires_in
            });

            return access_token;

        } catch (error) {
            console.error("   [Auth] ❌ Error crítico al refrescar token:", error.response?.data || error.message);
            throw error;
        }
    }
};

module.exports = tokenManager;