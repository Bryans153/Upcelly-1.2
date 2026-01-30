const express = require('express');
const router = express.Router();
const CategoryService = require('../services/category-service');

const categoryService = new CategoryService();

function initCategoryRoutes(db) {
    return router;
}

router.get('/search', async (req, res) => {
    try {
        const query = req.query.q;
        if (!query) return res.status(400).json({ success: false, error: 'Query requerida' });
        
        const results = await categoryService.searchCategories(query);
        res.json({ success: true, data: results });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

router.get('/:id/attributes', async (req, res) => {
    try {
        const results = await categoryService.getCategoryAttributes(req.params.id);
        res.json({ success: true, data: results });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = { router, initCategoryRoutes };