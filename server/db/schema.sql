-- TECHSYS'27 MySQL 8+ Database Schema
-- Run via: npm run db:init (with DB_CLIENT=mysql)

CREATE DATABASE IF NOT EXISTS techsys27
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE techsys27;

CREATE TABLE IF NOT EXISTS admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(64) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(120) NOT NULL DEFAULT 'Administrator',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sessions (
  id VARCHAR(128) PRIMARY KEY,
  admin_id INT NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sessions_admin FOREIGN KEY (admin_id)
    REFERENCES admins(id) ON DELETE CASCADE,
  INDEX idx_sessions_expires (expires_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(100) NOT NULL UNIQUE,
  title VARCHAR(160) NOT NULL,
  category VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  rules_json JSON NOT NULL,
  topics_json JSON NULL,
  participants VARCHAR(120) NOT NULL,
  duration VARCHAR(80) NOT NULL,
  timing VARCHAR(120) NOT NULL,
  venue VARCHAR(120) NOT NULL,
  registration_info VARCHAR(255) NOT NULL DEFAULT '',
  submission_deadline VARCHAR(100) NULL,
  submission_email VARCHAR(160) NULL,
  banner_url VARCHAR(500) NULL,
  icon_key VARCHAR(64) NOT NULL DEFAULT 'cpu',
  accent_color VARCHAR(32) NOT NULL DEFAULT '#00D9FF',
  sort_order INT NOT NULL DEFAULT 0,
  is_published TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_events_order (sort_order),
  INDEX idx_events_published (is_published)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS schedule_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(160) NOT NULL,
  time_label VARCHAR(100) NOT NULL,
  venue VARCHAR(120) NOT NULL,
  session_type VARCHAR(32) NOT NULL DEFAULT 'event',
  event_id INT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_schedule_event FOREIGN KEY (event_id)
    REFERENCES events(id) ON DELETE SET NULL,
  INDEX idx_schedule_order (sort_order)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS site_settings (
  setting_key VARCHAR(64) PRIMARY KEY,
  draft_json JSON NOT NULL,
  published_json JSON NOT NULL,
  has_unpublished_changes TINYINT(1) NOT NULL DEFAULT 0,
  published_at DATETIME NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS site_revisions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  setting_key VARCHAR(64) NOT NULL DEFAULT 'site_config',
  snapshot_json JSON NOT NULL,
  summary VARCHAR(255) NOT NULL DEFAULT 'Published update',
  created_by VARCHAR(64) NOT NULL DEFAULT 'admin',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_revisions_key (setting_key, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS media_assets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  filename VARCHAR(255) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  url VARCHAR(500) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  size_bytes INT NOT NULL,
  label VARCHAR(160) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS registrations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  pass_code VARCHAR(32) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  college VARCHAR(200) NOT NULL,
  department VARCHAR(140) NOT NULL,
  year_of_study VARCHAR(60) NOT NULL,
  email VARCHAR(160) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  events_json JSON NOT NULL,
  team_members TEXT NULL,
  transaction_id VARCHAR(120) NOT NULL,
  payment_proof_base64 MEDIUMTEXT NOT NULL,
  amount_label VARCHAR(40) NOT NULL DEFAULT '₹250',
  status VARCHAR(24) NOT NULL DEFAULT 'pending',
  admin_note VARCHAR(300) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_reg_status (status),
  INDEX idx_reg_created (created_at)
) ENGINE=InnoDB;
