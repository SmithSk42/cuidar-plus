-- Cuidar+: execute no banco existente selecionado no MySQL Workbench.
-- Não apaga nem modifica contas, pacientes ou rotinas existentes.
CREATE TABLE IF NOT EXISTS convites_profissionais (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(150) NULL,
    token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expira_em DATETIME NOT NULL,
    usado_em DATETIME NULL,
    revogado_em DATETIME NULL,
    fisioterapeuta_id INT NULL,
    CONSTRAINT fk_convite_profissional_conta FOREIGN KEY (fisioterapeuta_id)
        REFERENCES fisioterapeutas(id) ON DELETE RESTRICT,
    INDEX idx_convites_profissionais_email (email),
    CONSTRAINT chk_convite_profissional_estado CHECK (usado_em IS NULL OR revogado_em IS NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
