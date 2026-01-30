class ImageService {
    constructor(db) {
        this.db = db;
    }

    async uploadImageFromUrl(userId, url) {
        // En una fase avanzada, aquí usarías sharp para procesar la imagen
        // Por ahora, retornamos la URL tal cual para que ML la procese
        return { url: url };
    }
}

module.exports = ImageService;