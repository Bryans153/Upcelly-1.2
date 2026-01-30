const axios = require('axios');

class CategoryService {
    async searchCategories(query) {
        // Búsqueda de categorías por texto
        const response = await axios.get(`https://api.mercadolibre.com/sites/MEC/domain_discovery/search?q=${encodeURIComponent(query)}`);
        return response.data.map(item => ({
            categoryId: item.category_id,
            categoryName: item.category_name,
            path: item.domain_name
        }));
    }

    async getCategoryAttributes(categoryId) {
        // Obtener atributos (marca, modelo, EAN, etc.)
        const response = await axios.get(`https://api.mercadolibre.com/categories/${categoryId}/attributes`);
        const required = response.data.filter(attr => attr.tags && attr.tags.required);
        return {
            attributes: response.data,
            totalRequired: required.length
        };
    }
}

module.exports = CategoryService;