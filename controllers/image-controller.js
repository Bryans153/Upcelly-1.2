const express = require('express');
const router = express.Router();
const multer = require('multer');
const ImageService = require('../services/image-service');

const upload = multer({ storage: multer.memoryStorage() });

function initImageRoutes(db) {
    const imageService = new ImageService(db);
    
    router.post('/upload', upload.single('image'), async (req, res) => {
        try {
            if (!req.file) throw new Error('No se recibió archivo');
            // Aquí llamarías a la lógica de procesamiento (sharp) en ImageService
            res.json({ success: true, message: 'Imagen recibida' });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    return router;
}

module.exports = { router, initImageRoutes };