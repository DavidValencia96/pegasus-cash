CREATE DATABASE IF NOT EXISTS finanzas_app
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE finanzas_app;

-- 1. USUARIOS Y ROLES
CREATE TABLE IF NOT EXISTS users (
    id                CHAR(36) PRIMARY KEY,
    email             VARCHAR(255) NOT NULL UNIQUE,
    password_hash     TEXT NULL,
    full_name         VARCHAR(150) NOT NULL,
    role              ENUM('user', 'admin') NOT NULL DEFAULT 'user',
    whatsapp_phone    VARCHAR(20) NULL UNIQUE,
    whatsapp_verified BOOLEAN NOT NULL DEFAULT FALSE,
    currency          CHAR(3) NOT NULL DEFAULT 'COP',
    is_email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at        TIMESTAMP NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. SESIONES (Refresh Token Rotation + revocación inmediata + inactividad)
CREATE TABLE IF NOT EXISTS sessions (
    id                 CHAR(36) PRIMARY KEY,
    user_id            CHAR(36) NOT NULL,
    refresh_token_hash CHAR(64) NOT NULL UNIQUE,
    user_agent         VARCHAR(255) NULL,
    ip_address         VARCHAR(45) NULL,
    last_seen_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at         TIMESTAMP NOT NULL,
    revoked_at         TIMESTAMP NULL,
    created_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_sessions_user_active (user_id, revoked_at, expires_at),
    CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. CÓDIGOS DE SEGURIDAD (OTP por Correo)
CREATE TABLE IF NOT EXISTS otp_codes (
    id         CHAR(36) PRIMARY KEY,
    user_id    CHAR(36) NOT NULL,
    code_hash  CHAR(64) NOT NULL,
    purpose    ENUM('verify_email', 'reset_password', 'link_whatsapp', 'export_full_excel', 'delete_account') NOT NULL,
    attempts   TINYINT UNSIGNED NOT NULL DEFAULT 0,
    expires_at TIMESTAMP NOT NULL,
    used_at    TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_otp_user_purpose (user_id, purpose, used_at),
    CONSTRAINT fk_otp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. CATEGORÍAS PERSONALIZABLES (Icono + Color seguros)
CREATE TABLE IF NOT EXISTS categories (
    id            CHAR(36) PRIMARY KEY,
    user_id       CHAR(36) NOT NULL,
    name          VARCHAR(60) NOT NULL,
    type          ENUM('gasto', 'ingreso', 'deuda') NOT NULL,
    icon          VARCHAR(40) NOT NULL DEFAULT 'tag',
    color         CHAR(7) NOT NULL DEFAULT '#0F766E',
    monthly_limit DECIMAL(14, 2) NULL,
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at    TIMESTAMP NULL,
    UNIQUE KEY uq_user_cat_type (user_id, name, type),
    CONSTRAINT fk_categories_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. TRANSACCIONES (Ingresos y Gastos)
CREATE TABLE IF NOT EXISTS transactions (
    id              CHAR(36) PRIMARY KEY,
    user_id         CHAR(36) NOT NULL,
    category_id     CHAR(36) NULL,
    type            ENUM('gasto', 'ingreso') NOT NULL,
    amount          DECIMAL(14, 2) NOT NULL,
    description     VARCHAR(255) NOT NULL,
    occurred_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    origin          ENUM('web', 'whatsapp') NOT NULL DEFAULT 'web',
    idempotency_key VARCHAR(100) NULL UNIQUE,
    created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at      TIMESTAMP NULL,
    INDEX idx_tx_user_date (user_id, occurred_at),
    CONSTRAINT fk_tx_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_tx_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. DEUDAS
CREATE TABLE IF NOT EXISTS debts (
    id           CHAR(36) PRIMARY KEY,
    user_id      CHAR(36) NOT NULL,
    category_id  CHAR(36) NULL,
    creditor     VARCHAR(120) NOT NULL,
    total_amount DECIMAL(14, 2) NOT NULL,
    paid_amount  DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    due_date     DATE NULL,
    status       ENUM('pendiente', 'parcial', 'pagada') NOT NULL DEFAULT 'pendiente',
    notes        VARCHAR(500) NULL,
    created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at   TIMESTAMP NULL,
    INDEX idx_debts_user_status (user_id, status),
    CONSTRAINT fk_debts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_debts_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. AUDITORÍA (Sin contraseñas ni datos sensibles)
CREATE TABLE IF NOT EXISTS audit_logs (
    id         CHAR(36) PRIMARY KEY,
    user_id    CHAR(36) NULL,
    action     VARCHAR(60) NOT NULL,
    entity     VARCHAR(40) NULL,
    entity_id  CHAR(36) NULL,
    ip_address VARCHAR(45) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_audit_user (user_id, created_at),
    CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. HISTORIAL DE INICIOS DE SESIÓN
CREATE TABLE IF NOT EXISTS login_history (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    user_id     CHAR(36) NOT NULL,
    ip_address  VARCHAR(45) NOT NULL,
    user_agent  TEXT,
    device_info VARCHAR(100),
    location    VARCHAR(100) DEFAULT 'Desconocida',
    status      ENUM('Exitoso', 'Fallido') NOT NULL,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_user_login (user_id, created_at DESC),
    CONSTRAINT fk_login_history_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


USE finanzas_app;

-- 1. Divisa real del movimiento + tasa de referencia opcional al momento del registro
ALTER TABLE transactions
  ADD COLUMN currency CHAR(3) NOT NULL DEFAULT 'COP' AFTER amount,
  ADD COLUMN fx_rate DECIMAL(14, 6) NULL AFTER currency,
  ADD INDEX idx_tx_user_currency (user_id, currency, occurred_at);

-- 2. (Opcional) Histórico de tasas de cambio para auditoría / conversión reproducible
CREATE TABLE IF NOT EXISTS exchange_rates (
    id            CHAR(36) PRIMARY KEY,
    base_currency CHAR(3) NOT NULL,
    quote_currency CHAR(3) NOT NULL,
    rate          DECIMAL(14, 6) NOT NULL,
    effective_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source        VARCHAR(40) NOT NULL DEFAULT 'manual',
    INDEX idx_fx_pair_date (base_currency, quote_currency, effective_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;