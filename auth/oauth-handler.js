const axios = require('axios');
const tokenManager = require('./token-manager');

const oauthHandler = {
    getAuthUrl: () => {
        return `https://auth.mercadolibre.com.ec/authorization?response_type=code&client_id=${process.env.MELI_CLIENT_ID}&redirect_uri=${process.env.MELI_REDIRECT_URI}`;
    },

    handleCallback: async (code, db) => {
        console.log("   [OAuth] 📡 Enviando código a Mercado Libre...");
        
        try {
            const response = await axios.post('https://api.mercadolibre.com/oauth/token', null, {
                params: {
                    grant_type: 'authorization_code',
                    client_id: process.env.MELI_CLIENT_ID,
                    client_secret: process.env.MELI_CLIENT_SECRET,
                    code: code,
                    redirect_uri: process.env.MELI_REDIRECT_URI
                },
                timeout: 5000 // Si en 5 seg no responde, cancela para no trabarse
            });

            console.log("   [OAuth] ✅ Token recibido. Pasando a guardar en BD...");
            await tokenManager.saveTokens(db, response.data);
            return response.data;

        } catch (error) {
            const errorDetail = error.response?.data?.message || error.message;
            console.error("   [OAuth] ❌ Falló el intercambio:", errorDetail);
            throw new Error(errorDetail);
        }
    }
};

module.exports = oauthHandler;