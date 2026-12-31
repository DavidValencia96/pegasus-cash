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

-- 5. TRANSACCIONES (Ingresos y Gastos + multimoneda)
CREATE TABLE IF NOT EXISTS transactions (
    id              CHAR(36) PRIMARY KEY,
    user_id         CHAR(36) NOT NULL,
    category_id     CHAR(36) NULL,
    type            ENUM('gasto', 'ingreso') NOT NULL,
    amount          DECIMAL(14, 2) NOT NULL,
    currency        CHAR(3) NOT NULL DEFAULT 'COP',
    fx_rate         DECIMAL(14, 6) NULL,
    description     VARCHAR(255) NOT NULL,
    occurred_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    origin          ENUM('web', 'whatsapp') NOT NULL DEFAULT 'web',
    idempotency_key VARCHAR(100) NULL UNIQUE,
    created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at      TIMESTAMP NULL,
    INDEX idx_tx_user_date (user_id, occurred_at),
    INDEX idx_tx_user_currency (user_id, currency, occurred_at),
    CONSTRAINT fk_tx_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_tx_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. DEUDAS
CREATE TABLE IF NOT EXISTS debts (
    id           CHAR(36) PRIMARY KEY,
    user_id      CHAR(36) NOT NULL,
    category_id  CHAR(36) NULL,
    creditor     VARCHAR(120) NOT NULL,
    currency     ENUM('COP', 'USD') NOT NULL DEFAULT 'COP',
    total_amount DECIMAL(14, 2) NOT NULL,
    paid_amount  DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    due_date     DATE NULL,
    term_months  SMALLINT UNSIGNED NULL,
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

-- 9. HISTÓRICO DE TASAS DE CAMBIO
CREATE TABLE IF NOT EXISTS exchange_rates (
    id             CHAR(36) PRIMARY KEY,
    base_currency  CHAR(3) NOT NULL,
    quote_currency CHAR(3) NOT NULL,
    rate           DECIMAL(14, 6) NOT NULL,
    effective_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source         VARCHAR(40) NOT NULL DEFAULT 'manual',
    INDEX idx_fx_pair_date (base_currency, quote_currency, effective_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. REGLAS RECURRENTES
CREATE TABLE IF NOT EXISTS recurring_rules (
    id                  CHAR(36) PRIMARY KEY,
    user_id             CHAR(36) NOT NULL,
    category_id         CHAR(36) NULL,
    type                ENUM('gasto', 'ingreso') NOT NULL,
    amount              DECIMAL(14, 2) NOT NULL,
    currency            ENUM('COP', 'USD') NOT NULL DEFAULT 'COP',
    description         VARCHAR(255) NOT NULL,
    frequency           ENUM('mensual', 'quincenal', 'semanal') NOT NULL DEFAULT 'mensual',
    day_of_month        TINYINT UNSIGNED NOT NULL DEFAULT 1,
    active              TINYINT(1) NOT NULL DEFAULT 1,
    last_applied_period VARCHAR(7) NULL,
    created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at          TIMESTAMP NULL,
    INDEX idx_recurring_user_active (user_id, active, deleted_at),
    CONSTRAINT fk_recurring_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_recurring_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. APLICACIONES IDEMPOTENTES DE REGLAS RECURRENTES
CREATE TABLE IF NOT EXISTS recurring_rule_applications (
    id             CHAR(36) PRIMARY KEY,
    rule_id        CHAR(36) NOT NULL,
    user_id        CHAR(36) NOT NULL,
    period_key     VARCHAR(7) NOT NULL,
    transaction_id CHAR(36) NULL,
    applied_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_rule_period (rule_id, period_key),
    INDEX idx_app_user_period (user_id, period_key),
    CONSTRAINT fk_app_rule FOREIGN KEY (rule_id) REFERENCES recurring_rules(id) ON DELETE CASCADE,
    CONSTRAINT fk_app_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_app_tx FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. PREFERENCIAS DE CAPTURA RÁPIDA POR USUARIO
CREATE TABLE IF NOT EXISTS user_quick_capture_prefs (
    user_id                  CHAR(36) PRIMARY KEY,
    last_type                ENUM('gasto', 'ingreso') NOT NULL DEFAULT 'gasto',
    last_category_id         CHAR(36) NULL,
    last_expense_category_id CHAR(36) NULL,
    last_income_category_id  CHAR(36) NULL,
    last_currency            ENUM('COP', 'USD') NOT NULL DEFAULT 'COP',
    updated_at               TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_prefs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. PARCHES IDEMPOTENTES PARA BASES YA EXISTENTES (local y producción)
DROP PROCEDURE IF EXISTS pegasus_ensure_schema_updates;
DELIMITER //
CREATE PROCEDURE pegasus_ensure_schema_updates()
BEGIN
  -- transactions.currency
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'transactions' AND COLUMN_NAME = 'currency'
  ) THEN
    ALTER TABLE transactions ADD COLUMN currency CHAR(3) NOT NULL DEFAULT 'COP' AFTER amount;
  END IF;

  -- transactions.fx_rate
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'transactions' AND COLUMN_NAME = 'fx_rate'
  ) THEN
    ALTER TABLE transactions ADD COLUMN fx_rate DECIMAL(14, 6) NULL AFTER currency;
  END IF;

  -- transactions index
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'transactions' AND INDEX_NAME = 'idx_tx_user_currency'
  ) THEN
    ALTER TABLE transactions ADD INDEX idx_tx_user_currency (user_id, currency, occurred_at);
  END IF;

  -- debts.currency
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'debts' AND COLUMN_NAME = 'currency'
  ) THEN
    ALTER TABLE debts ADD COLUMN currency ENUM('COP', 'USD') NOT NULL DEFAULT 'COP' AFTER creditor;
  END IF;

  -- debts.term_months
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'debts' AND COLUMN_NAME = 'term_months'
  ) THEN
    ALTER TABLE debts ADD COLUMN term_months SMALLINT UNSIGNED NULL AFTER due_date;
  END IF;
END //
DELIMITER ;

USE finanzas_app;

CREATE TABLE IF NOT EXISTS debt_payments (
    id                  CHAR(36) PRIMARY KEY,
    debt_id             CHAR(36) NOT NULL,
    user_id             CHAR(36) NOT NULL,
    amount              DECIMAL(14, 2) NOT NULL,
    currency            ENUM('COP', 'USD') NOT NULL DEFAULT 'COP',
    recorded_as_expense TINYINT(1) NOT NULL DEFAULT 0,
    transaction_id      CHAR(36) NULL,
    note                VARCHAR(255) NULL,
    paid_at             TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_debt_payments_debt (debt_id, paid_at DESC),
    INDEX idx_debt_payments_user (user_id, created_at DESC),
    CONSTRAINT fk_dp_debt FOREIGN KEY (debt_id) REFERENCES debts(id) ON DELETE CASCADE,
    CONSTRAINT fk_dp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_dp_tx FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP PROCEDURE IF EXISTS pegasus_ensure_debt_payments_updates;
DELIMITER //
CREATE PROCEDURE pegasus_ensure_debt_payments_updates()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'transactions' AND COLUMN_NAME = 'debt_id'
  ) THEN
    ALTER TABLE transactions ADD COLUMN debt_id CHAR(36) NULL AFTER category_id;
    ALTER TABLE transactions
      ADD CONSTRAINT fk_tx_debt FOREIGN KEY (debt_id) REFERENCES debts(id) ON DELETE SET NULL;
  END IF;
END //
DELIMITER ;

CALL pegasus_ensure_debt_payments_updates();
DROP PROCEDURE IF EXISTS pegasus_ensure_debt_payments_updates;

CALL pegasus_ensure_schema_updates();
DROP PROCEDURE IF EXISTS pegasus_ensure_schema_updates;

