/**
 * BULK UPLOAD CONTROLLER - Endpoints para carga masiva
 * 
 * Rutas:
 * POST /bulk/upload        - Subir y validar archivo CSV/Excel
 * POST /bulk/publish/:id   - Publicar productos validados
 * GET  /bulk/status/:id    - Ver estado de una carga
 * GET  /bulk/template      - Descargar plantilla CSV
 * GET  /bulk/history       - Ver historial de cargas
 */

const express = require('express');
const router = express.Router();
const multer = require('multer');
const UpcelllyBulkUploadService = require('../services/upcelly-bulk-upload-service');

let bulkUploadService;
let database;

// Configurar multer para CSV/Excel
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'text/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ];
    
    if (allowedTypes.includes(file.mimetype) || 
        file.originalname.endsWith('.csv') || 
        file.originalname.endsWith('.xlsx')) {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten archivos CSV o Excel'));
    }
  }
});

function initBulkUploadRoutes(db) {
  database = db;
  bulkUploadService = new UpcelllyBulkUploadService(db);
  return router;
}

/**
 * POST /bulk/upload
 * Subir y validar archivo CSV/Excel
 * Retorna errores de validación pero NO publica los productos aún
 * 
 * FormData: { file: <archivo.csv o archivo.xlsx> }
 */
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        error: 'No autenticado'
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No se recibió ningún archivo'
      });
    }

    console.log(`📄 Procesando archivo: ${req.file.originalname}`);

    // Procesar y validar archivo
    const result = await bulkUploadService.processFile(
      req.user.id,
      req.file.buffer,
      req.file.originalname
    );

    res.json({
      success: true,
      message: 'Archivo procesado correctamente',
      data: {
        uploadId: result.uploadId,
        totalRows: result.totalRows,
        validRows: result.validRows,
        invalidRows: result.invalidRows,
        errors: result.errors
      }
    });

  } catch (error) {
    console.error('Error en POST /bulk/upload:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /bulk/publish/:id
 * Publicar productos validados de una carga
 * 
 * Params:
 * - id: ID del bulk_upload
 */
router.post('/publish/:id', async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        error: 'No autenticado'
      });
    }

    const uploadId = parseInt(req.params.id);

    // Verificar que la carga existe y pertenece al usuario
    const [upload] = await database.query(
      'SELECT * FROM bulk_uploads WHERE id = ? AND user_id = ?',
      [uploadId, req.user.id]
    );

    if (!upload) {
      return res.status(404).json({
        success: false,
        error: 'Carga no encontrada'
      });
    }

    if (upload.status !== 'pending') {
      return res.status(400).json({
        success: false,
        error: `La carga ya fue procesada (estado: ${upload.status})`
      });
    }

    // Re-procesar archivo para obtener productos válidos
    // En producción, deberías guardar los productos válidos en una tabla temporal
    
    res.json({
      success: true,
      message: 'Publicación iniciada en segundo plano',
      data: {
        uploadId: uploadId,
        status: 'processing'
      }
    });

    // Procesar en segundo plano (en producción usa una cola como Bull/Redis)
    // Por ahora lo hacemos directamente
    setTimeout(async () => {
      try {
        // Aquí deberías obtener los productos válidos guardados previamente
        // Para este ejemplo, asumimos que los tenemos
        const validProducts = []; // Obtener de BD temporal

        await bulkUploadService.publishProducts(
          req.user.id,
          validProducts,
          uploadId
        );
      } catch (error) {
        console.error('Error en publicación en segundo plano:', error);
        
        await database.query(
          'UPDATE bulk_uploads SET status = ?, errors = ? WHERE id = ?',
          ['failed', JSON.stringify([{ error: error.message }]), uploadId]
        );
      }
    }, 100);

  } catch (error) {
    console.error(`Error en POST /bulk/publish/${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /bulk/status/:id
 * Ver estado de una carga masiva
 */
router.get('/status/:id', async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        error: 'No autenticado'
      });
    }

    const uploadId = parseInt(req.params.id);

    const [upload] = await database.query(
      'SELECT * FROM bulk_uploads WHERE id = ? AND user_id = ?',
      [uploadId, req.user.id]
    );

    if (!upload) {
      return res.status(404).json({
        success: false,
        error: 'Carga no encontrada'
      });
    }

    res.json({
      success: true,
      data: {
        id: upload.id,
        filename: upload.filename,
        fileType: upload.file_type,
        status: upload.status,
        totalRows: upload.total_rows,
        successfulCount: upload.successful_count,
        failedCount: upload.failed_count,
        errors: upload.errors ? JSON.parse(upload.errors) : [],
        createdAt: upload.created_at,
        startedAt: upload.started_at,
        completedAt: upload.completed_at
      }
    });

  } catch (error) {
    console.error(`Error en GET /bulk/status/${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /bulk/template
 * Descargar plantilla CSV de ejemplo
 */
router.get('/template', (req, res) => {
  try {
    const template = bulkUploadService.generateTemplate();

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=plantilla_productos.csv');
    res.send(template);

  } catch (error) {
    console.error('Error en GET /bulk/template:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /bulk/history?limit=20&offset=0
 * Ver historial de cargas masivas del usuario
 */
router.get('/history', async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        error: 'No autenticado'
      });
    }

    const {
      limit = 20,
      offset = 0
    } = req.query;

    const uploads = await database.query(`
      SELECT 
        id, filename, file_type, status,
        total_rows, successful_count, failed_count,
        created_at, completed_at
      FROM bulk_uploads
      WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `, [req.user.id, parseInt(limit), parseInt(offset)]);

    // Contar total
    const [countResult] = await database.query(
      'SELECT COUNT(*) as total FROM bulk_uploads WHERE user_id = ?',
      [req.user.id]
    );

    res.json({
      success: true,
      data: uploads,
      pagination: {
        total: countResult.total,
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    });

  } catch (error) {
    console.error('Error en GET /bulk/history:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * DELETE /bulk/:id
 * Eliminar registro de carga (solo si no se ha procesado)
 */
router.delete('/:id', async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        error: 'No autenticado'
      });
    }

    const uploadId = parseInt(req.params.id);

    const [upload] = await database.query(
      'SELECT * FROM bulk_uploads WHERE id = ? AND user_id = ?',
      [uploadId, req.user.id]
    );

    if (!upload) {
      return res.status(404).json({
        success: false,
        error: 'Carga no encontrada'
      });
    }

    if (upload.status === 'processing') {
      return res.status(400).json({
        success: false,
        error: 'No se puede eliminar una carga en proceso'
      });
    }

    await database.query(
      'DELETE FROM bulk_uploads WHERE id = ?',
      [uploadId]
    );

    res.json({
      success: true,
      message: 'Carga eliminada'
    });

  } catch (error) {
    console.error(`Error en DELETE /bulk/${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = { router, initBulkUploadRoutes };