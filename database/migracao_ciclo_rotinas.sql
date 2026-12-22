USE cuidar_plus;
ALTER TABLE rotinas MODIFY COLUMN status ENUM('Ativa', 'Concluida', 'Cancelada', 'Substituida', 'Suspensa', 'Encerrada') NOT NULL DEFAULT 'Ativa';
CREATE TABLE IF NOT EXISTS rotinas_interrupcoes (
 id INT AUTO_INCREMENT PRIMARY KEY,
 rotina_id INT NOT NULL,
 tipo ENUM('Suspensao','Encerramento') NOT NULL,
 motivo VARCHAR(100) NOT NULL,
 observacoes VARCHAR(1000) NULL,
 inicio DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 retomada_em DATETIME NULL,
 INDEX idx_interrupcao_rotina (rotina_id,inicio,retomada_em),
 FOREIGN KEY (rotina_id) REFERENCES rotinas(id) ON DELETE RESTRICT
) ENGINE=InnoDB;
