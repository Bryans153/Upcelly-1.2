const axios = require('axios');
const TokenManager = require('../auth/token-manager');

class MeliApiClient {
    constructor(db) {
        this.baseUrl = 'https://api.mercadolibre.com';
        this.tokenManager = new TokenManager(db);
    }

    async getHeaders(userId) {
        const token = await this.tokenManager.getValidToken(userId);
        return {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        };
    }

    async get(endpoint, userId) {
        const headers = await this.getHeaders(userId);
        const response = await axios.get(`${this.baseUrl}${endpoint}`, { headers });
        return response.data;
    }

    async post(endpoint, userId, data) {
        const headers = await this.getHeaders(userId);
        const response = await axios.post(`${this.baseUrl}${endpoint}`, data, { headers });
        return response.data;
    }
}

module.exports = MeliApiClient;