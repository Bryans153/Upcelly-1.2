require('dotenv').config();
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

async function setupDatabase() {
    // Se conecta usando los datos de tu .env 
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '', // Usará tu clave: Estalin_153 
        multipleStatements: true 
    });

    try {
        console.log('⏳ Iniciando la configuración de Upcelly...');

        // Leemos el archivo SQL directamente de la carpeta database
        const schemaPath = path.join(__dirname, 'database', 'upcelly-schema.sql');
        const sql = fs.readFileSync(schemaPath, 'utf8');

        // Ejecutamos el SQL sin ninguna limpieza de texto
        console.log('🚀 Creando tablas en MySQL...');
        await connection.query(sql);

        console.log('✅ Base de datos configurada con éxito.');
        
    } catch (error) {
        console.error('❌ Error en el proceso:', error.message);
    } finally {
        await connection.end();
        process.exit();
    }
}

setupDatabase();