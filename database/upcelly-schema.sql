-- Creamos la base de datos con el nombre estándar del proyecto
CREATE DATABASE IF NOT EXISTS upcelly CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE upcelly;

-- Tabla de Usuarios
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla para tokens de Mercado Libre Ecuador
CREATE TABLE IF NOT EXISTS meli_tokens (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  meli_user_id BIGINT NOT NULL,
  access_token VARCHAR(500) NOT NULL,
  refresh_token VARCHAR(500) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  meli_site_id VARCHAR(10) DEFAULT 'MEC',
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla de Productos
CREATE TABLE IF NOT EXISTS products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  meli_item_id VARCHAR(50) UNIQUE,
  title VARCHAR(255) NOT NULL,
  category_id VARCHAR(50) NOT NULL,
  price DECIMAL(15, 2) NOT NULL,
  currency_id VARCHAR(10) DEFAULT 'USD',
  available_quantity INT NOT NULL DEFAULT 0,
  status ENUM('draft', 'published', 'paused', 'closed') DEFAULT 'draft',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Insertar el usuario administrador para Bryan Acosta
INSERT IGNORE INTO users (id, email, password_hash, name) 
VALUES (1, 'admin@upcelly.com', 'admin_pass', 'Bryan Acosta');