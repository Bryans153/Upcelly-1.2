/**
 * UPCELLY BULK UPLOAD SERVICE - Carga masiva optimizada para Ecuador
 * Características específicas para el mercado ecuatoriano
 */

const Papa = require('papaparse');
const XLSX = require('xlsx');
const ProductService = require('./product-service');
const ImageService = require('./image-service');

class UpcelllyBulkUploadService {
  constructor(database) {
    this.db = database;
    this.productService = new ProductService(database);
    this.imageService = new ImageService(database);
    
    // Configuración para Ecuador (MEC)
    this.siteId = 'MEC';
    this.currency = 'USD'; // Ecuador usa dólares
    this.batchSize = 10; // Procesar de 10 en 10
  }

  /**
   * Parsear CSV con validación para Ecuador
   */
  async parseCSV(fileBuffer) {
    try {
      const csvText = fileBuffer.toString('utf-8');

      return new Promise((resolve, reject) => {
        Papa.parse(csvText, {
          header: true,
          skipEmptyLines: true,
          transformHeader: (header) => header.trim().toLowerCase(),
          complete: (results) => {
            console.log(`✅ CSV parseado: ${results.data.length} productos`);
            resolve(results.data);
          },
          error: (error) => {
            console.error('Error parseando CSV:', error);
            reject(new Error('Error al leer el archivo CSV'));
          }
        });
      });
    } catch (error) {
      console.error('Error en parseCSV:', error);
      throw error;
    }
  }

  /**
   * Parsear Excel
   */
  async parseExcel(fileBuffer) {
    try {
      const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(worksheet);

      console.log(`✅ Excel parseado: ${data.length} productos`);
      return data;
    } catch (error) {
      console.error('Error en parseExcel:', error);
      throw new Error('Error al leer el archivo Excel');
    }
  }

  /**
   * Validar productos con reglas específicas para Ecuador
   */
  validateProducts(products) {
    const errors = [];
    const valid = [];
    const warnings = [];

    for (let i = 0; i < products.length; i++) {
      const product = products[i];
      const rowErrors = [];
      const rowWarnings = [];

      // Normalizar nombres de campos
      const normalizedProduct = this._normalizeProductFields(product);

      // Validar título
      if (!normalizedProduct.title || normalizedProduct.title.trim() === '') {
        rowErrors.push('Título es requerido');
      } else if (normalizedProduct.title.length < 10) {
        rowWarnings.push('El título es muy corto (mínimo 10 caracteres recomendado)');
      } else if (normalizedProduct.title.length > 60) {
        rowWarnings.push('El título es muy largo (máximo 60 caracteres recomendado)');
      }

      // Validar categoría
      if (!normalizedProduct.category_id) {
        rowErrors.push('ID de categoría es requerido');
      }

      // Validar precio (USD en Ecuador)
      if (!normalizedProduct.price || isNaN(parseFloat(normalizedProduct.price))) {
        rowErrors.push('Precio inválido');
      } else {
        const price = parseFloat(normalizedProduct.price);
        if (price <= 0) {
          rowErrors.push('Precio debe ser mayor a 0');
        }
        if (price < 1) {
          rowWarnings.push('Precio muy bajo (menor a $1)');
        }
        if (price > 100000) {
          rowWarnings.push('Precio muy alto (mayor a $100,000)');
        }
      }

      // Validar stock
      if (!normalizedProduct.available_quantity || isNaN(parseInt(normalizedProduct.available_quantity))) {
        rowErrors.push('Cantidad inválida');
      } else {
        const qty = parseInt(normalizedProduct.available_quantity);
        if (qty < 0) {
          rowErrors.push('Cantidad no puede ser negativa');
        }
        if (qty === 0) {
          rowWarnings.push('Stock en 0 - el producto no se podrá vender');
        }
      }

      // Validar condición
      if (!normalizedProduct.condition) {
        normalizedProduct.condition = 'new'; // Por defecto nuevo
        rowWarnings.push('Condición no especificada - asignando "nuevo"');
      } else if (!['new', 'used'].includes(normalizedProduct.condition.toLowerCase())) {
        rowErrors.push('Condición debe ser "new" o "used"');
      }

      // Validar modo de compra
      if (!normalizedProduct.buying_mode) {
        normalizedProduct.buying_mode = 'buy_it_now'; // Por defecto compra inmediata
      } else if (!['buy_it_now', 'auction'].includes(normalizedProduct.buying_mode.toLowerCase())) {
        rowErrors.push('Modo de compra debe ser "buy_it_now" o "auction"');
      }

      // Validar descripción
      if (!normalizedProduct.description || normalizedProduct.description.trim() === '') {
        rowWarnings.push('Descripción vacía - se recomienda agregar descripción');
      }

      // Validar imágenes
      if (!normalizedProduct.image_urls || normalizedProduct.image_urls.trim() === '') {
        rowWarnings.push('Sin imágenes - se recomienda agregar al menos 1 imagen');
      }

      // Asegurar currency USD para Ecuador
      normalizedProduct.currency_id = 'USD';

      // Si hay errores, agregar a lista de errores
      if (rowErrors.length > 0) {
        errors.push({
          row: i + 2,
          product: normalizedProduct.title || 'Sin título',
          errors: rowErrors,
          warnings: rowWarnings
        });
      } else {
        // Agregar producto válido
        valid.push({
          ...normalizedProduct,
          price: parseFloat(normalizedProduct.price),
          available_quantity: parseInt(normalizedProduct.available_quantity),
          rowNumber: i + 2,
          warnings: rowWarnings
        });

        // Agregar warnings a la lista general si existen
        if (rowWarnings.length > 0) {
          warnings.push({
            row: i + 2,
            product: normalizedProduct.title,
            warnings: rowWarnings
          });
        }
      }
    }

    return {
      valid: errors.length === 0,
      validProducts: valid,
      errors: errors,
      warnings: warnings,
      totalRows: products.length,
      validRows: valid.length,
      invalidRows: errors.length
    };
  }

  /**
   * Normalizar nombres de campos del CSV/Excel
   */
  _normalizeProductFields(product) {
    const normalized = {};

    // Mapeo de posibles nombres de campos
    const fieldMappings = {
      title: ['title', 'titulo', 'nombre', 'producto'],
      category_id: ['category_id', 'categoria_id', 'categoria', 'category'],
      price: ['price', 'precio', 'valor'],
      currency_id: ['currency_id', 'moneda', 'currency'],
      available_quantity: ['available_quantity', 'cantidad', 'stock', 'existencia'],
      condition: ['condition', 'condicion', 'estado'],
      buying_mode: ['buying_mode', 'modo_compra', 'tipo_venta'],
      listing_type_id: ['listing_type_id', 'tipo_publicacion'],
      description: ['description', 'descripcion', 'detalle'],
      image_urls: ['image_urls', 'imagenes', 'images', 'fotos'],
      warranty: ['warranty', 'garantia'],
      video_id: ['video_id', 'video']
    };

    // Normalizar cada campo
    for (const [standardField, variations] of Object.entries(fieldMappings)) {
      for (const variation of variations) {
        if (product[variation] !== undefined && product[variation] !== null) {
          normalized[standardField] = product[variation];
          break;
        }
      }
    }

    return normalized;
  }

  /**
   * Publicar productos en lote con progreso
   */
  async publishProducts(userId, products, uploadId) {
    const results = {
      successful: [],
      failed: [],
      total: products.length,
      progress: 0
    };

    console.log(`🚀 Iniciando publicación de ${products.length} productos para usuario ${userId}`);

    // Actualizar estado
    await this.db.query(
      'UPDATE bulk_uploads SET status = ?, started_at = NOW() WHERE id = ?',
      ['processing', uploadId]
    );

    // Procesar en batches
    for (let i = 0; i < products.length; i += this.batchSize) {
      const batch = products.slice(i, i + this.batchSize);
      
      console.log(`📦 Procesando batch ${Math.floor(i / this.batchSize) + 1} de ${Math.ceil(products.length / this.batchSize)}`);

      for (const product of batch) {
        try {
          // Procesar imágenes
          const pictures = [];
          if (product.image_urls) {
            const imageUrls = product.image_urls.split(',').map(url => url.trim()).filter(url => url);
            
            for (const url of imageUrls.slice(0, 12)) { // Máximo 12 imágenes
              try {
                const uploadedImage = await this.imageService.uploadImageFromUrl(userId, url);
                pictures.push(uploadedImage.url);
              } catch (error) {
                console.error(`⚠️  Error subiendo imagen ${url}:`, error.message);
              }
            }
          }

          // Preparar datos del producto
          const productData = {
            title: product.title,
            category_id: product.category_id,
            price: product.price,
            currency_id: 'USD', // Ecuador usa dólares
            available_quantity: product.available_quantity,
            buying_mode: product.buying_mode || 'buy_it_now',
            condition: product.condition,
            description: product.description || '',
            listing_type_id: product.listing_type_id || 'gold_special',
            pictures: pictures,
            warranty: product.warranty
          };

          // Publicar en ML
          const result = await this.productService.createProduct(userId, productData);

          // Guardar en BD local
          await this.db.query(`
            INSERT INTO products (
              user_id, meli_item_id, title, category_id, price,
              currency_id, available_quantity, buying_mode,
              condition_type, description, status, permalink,
              thumbnail, published_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, NOW())
          `, [
            userId, result.id, product.title, product.category_id,
            product.price, 'USD', product.available_quantity,
            product.buying_mode, product.condition, product.description,
            result.permalink, result.thumbnail
          ]);

          results.successful.push({
            row: product.rowNumber,
            title: product.title,
            itemId: result.id,
            permalink: result.permalink,
            warnings: product.warnings
          });

          console.log(`✅ [${results.successful.length}/${products.length}] ${product.title}`);

        } catch (error) {
          console.error(`❌ Error con producto "${product.title}":`, error.message);
          
          results.failed.push({
            row: product.rowNumber,
            title: product.title,
            error: error.message
          });
        }

        // Actualizar progreso
        results.progress = Math.round(((results.successful.length + results.failed.length) / products.length) * 100);
        
        // Actualizar cada 5 productos
        if ((results.successful.length + results.failed.length) % 5 === 0) {
          await this.db.query(
            'UPDATE bulk_uploads SET successful_count = ?, failed_count = ? WHERE id = ?',
            [results.successful.length, results.failed.length, uploadId]
          );
        }
      }

      // Pausa entre batches para no saturar API
      if (i + this.batchSize < products.length) {
        await this._sleep(2000); // 2 segundos entre batches
      }
    }

    // Actualizar estado final
    const finalStatus = results.failed.length === 0 ? 'completed' : 'completed';
    
    await this.db.query(`
      UPDATE bulk_uploads 
      SET status = ?, 
          successful_count = ?, 
          failed_count = ?,
          errors = ?,
          completed_at = NOW()
      WHERE id = ?
    `, [
      finalStatus,
      results.successful.length,
      results.failed.length,
      JSON.stringify(results.failed),
      uploadId
    ]);

    console.log(`✅ Carga completada: ${results.successful.length} éxitos, ${results.failed.length} fallos`);

    return results;
  }

  /**
   * Procesar archivo completo
   */
  async processFile(userId, fileBuffer, filename) {
    try {
      console.log(`📄 Procesando archivo: ${filename}`);

      const fileType = filename.toLowerCase().endsWith('.csv') ? 'csv' : 'xlsx';

      // Parsear
      let products;
      if (fileType === 'csv') {
        products = await this.parseCSV(fileBuffer);
      } else {
        products = await this.parseExcel(fileBuffer);
      }

      // Validar
      const validation = this.validateProducts(products);

      // Crear registro
      const uploadResult = await this.db.query(`
        INSERT INTO bulk_uploads (
          user_id, filename, file_type, total_rows, status
        ) VALUES (?, ?, ?, ?, 'pending')
      `, [userId, filename, fileType, products.length]);

      return {
        uploadId: uploadResult.insertId,
        ...validation
      };
    } catch (error) {
      console.error('Error procesando archivo:', error);
      throw error;
    }
  }

  /**
   * Generar plantilla CSV para Ecuador
   */
  generateTemplate() {
    const template = `title,category_id,price,currency_id,available_quantity,condition,buying_mode,listing_type_id,description,image_urls
iPhone 13 Pro Max 256GB,MEC1055,1200,USD,5,new,buy_it_now,gold_special,"iPhone nuevo sellado. Garantía 1 año.",https://example.com/img1.jpg,https://example.com/img2.jpg
Samsung Galaxy S22 128GB,MEC1055,850,USD,3,new,buy_it_now,gold_special,"Samsung Galaxy S22. Pantalla AMOLED.",https://example.com/img3.jpg
MacBook Pro M2 13 pulgadas,MEC1649,2800,USD,2,new,buy_it_now,gold_special,"MacBook Pro chip M2. 16GB RAM, 512GB SSD.",https://example.com/img4.jpg
Mesa de comedor 6 puestos,MEC3937,350,USD,10,new,buy_it_now,free,"Mesa de madera maciza. Incluye 6 sillas.",https://example.com/img5.jpg
Zapatillas Nike Air Max,MEC111551,120,USD,15,new,buy_it_now,gold_special,"Zapatillas deportivas Nike. Tallas disponibles.",https://example.com/img6.jpg`;

    return template;
  }

  _sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = UpcelllyBulkUploadService;