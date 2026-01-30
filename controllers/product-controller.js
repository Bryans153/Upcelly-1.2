/**
 * UPCELLY - Controlador de Productos
 */
const express = require('express');
const router = express.Router();
const productService = require('../services/product-service');

function initProductRoutes(db) {
    router.get('/', async (req, res) => {
        try {
            const products = await productService.getSellerProducts(db);
            res.json({ success: true, products });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    });

    return router;
}

module.exports = { router, initProductRoutes };