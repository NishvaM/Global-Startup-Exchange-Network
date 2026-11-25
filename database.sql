CREATE DATABASE IF NOT EXISTS gsen_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE gsen_db;

-- A single identity table keeps authentication and messaging consistent across all roles.
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  company_name VARCHAR(180) NULL,
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  type ENUM('startup','investor','mentor','localpartner') NOT NULL,
  industry VARCHAR(120) NULL,
  stage VARCHAR(50) NULL,
  funding_needed DECIMAL(15,2) NULL,
  investment_focus VARCHAR(180) NULL,
  investment_range VARCHAR(120) NULL,
  expertise VARCHAR(255) NULL,
  experience_years SMALLINT UNSIGNED NULL,
  country VARCHAR(100) NULL,
  services_offered TEXT NULL,
  bio TEXT NULL,
  website VARCHAR(255) NULL,
  avatar VARCHAR(500) NULL,
  status ENUM('online','offline') NOT NULL DEFAULT 'offline',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_type (type),
  INDEX idx_users_country (country)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS fund_requests (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  startup_id INT UNSIGNED NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  purpose TEXT NOT NULL,
  timeline SMALLINT UNSIGNED NULL,
  equity DECIMAL(5,2) NULL,
  business_plan_url VARCHAR(500) NULL,
  financial_projections_url VARCHAR(500) NULL,
  status ENUM('pending','approved','rejected','cancelled') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_fund_startup FOREIGN KEY (startup_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_fund_startup_created (startup_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS messages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sender_id INT UNSIGNED NOT NULL,
  receiver_id INT UNSIGNED NOT NULL,
  content TEXT NOT NULL,
  timestamp DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT fk_message_sender FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_message_receiver FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_message_conversation (sender_id, receiver_id, timestamp)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS connections (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  requester_id INT UNSIGNED NOT NULL,
  recipient_id INT UNSIGNED NOT NULL,
  status ENUM('pending','accepted','rejected') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_connection_requester FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_connection_recipient FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY uq_connection_pair (requester_id, recipient_id)
) ENGINE=InnoDB;
