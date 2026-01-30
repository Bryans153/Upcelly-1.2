/**
 * UPCELLY - Servicio de Productos
 */
const axios = require('axios');
const tokenManager = require('../auth/token-manager');

class ProductService {
    async getSellerProducts(db) {
        const tokens = await tokenManager.getTokens(db);
        if (!tokens) throw new Error("No hay tokens disponibles para Mercado Libre MEC");

        try {
            // 1. Buscamos los IDs de los items del vendedor
            const search = await axios.get(`https://api.mercadolibre.com/users/${tokens.meli_user_id}/items/search`, {
                headers: { Authorization: `Bearer ${tokens.access_token}` }
            });

            if (!search.data.results || search.data.results.length === 0) return [];

            // 2. Traemos el detalle (Multiget) de los primeros 20
            const ids = search.data.results.slice(0, 20).join(',');
            const items = await axios.get(`https://api.mercadolibre.com/items?ids=${ids}`, {
                headers: { Authorization: `Bearer ${tokens.access_token}` }
            });

            return items.data.map(res => ({
                meli_item_id: res.body.id,
                thumbnail: res.body.thumbnail,
                title: res.body.title,
                shipping_mode: res.body.shipping?.mode,
                status: res.body.status
            }));
        } catch (error) {
            console.error('Error en getSellerProducts:', error.response?.data || error.message);
            throw error;
        }
    }
}

module.exports = ProductService;