-- Cuidar+ atualização de acesso, rotinas e alertas. MySQL 8.0.
-- Faça backup antes de executar. Execute no banco existente, sem recriá-lo.
USE cuidar_plus;
DROP PROCEDURE IF EXISTS migrar_cuidar_acesso;
DELIMITER //
CREATE PROCEDURE migrar_cuidar_acesso()
BEGIN
  IF NOT EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='convites_cuidado' AND COLUMN_NAME='token_cifrado') THEN
    ALTER TABLE convites_cuidado ADD token_cifrado VARCHAR(255) NULL;
  END IF;
  IF NOT EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='convites_cuidado' AND COLUMN_NAME='revogado_em') THEN
    ALTER TABLE convites_cuidado ADD revogado_em DATETIME NULL;
  END IF;
  IF NOT EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='convites_cuidado' AND COLUMN_NAME='modo') THEN
    ALTER TABLE convites_cuidado ADD modo ENUM('Conta','Dispositivo') NOT NULL DEFAULT 'Conta';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='usuarios_domiciliares' AND COLUMN_NAME='modo') THEN
    ALTER TABLE usuarios_domiciliares ADD modo ENUM('Conta','Dispositivo') NOT NULL DEFAULT 'Conta';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='rotinas' AND COLUMN_NAME='substituida_por') THEN
    ALTER TABLE rotinas ADD substituida_por INT NULL, ADD CONSTRAINT fk_rotina_sucessora FOREIGN KEY(substituida_por) REFERENCES rotinas(id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='rotinas_itens' AND COLUMN_NAME='duracao_minutos') THEN
    ALTER TABLE rotinas_itens ADD duracao_minutos SMALLINT UNSIGNED NULL, ADD CONSTRAINT chk_rotina_item_duracao CHECK(duracao_minutos IS NULL OR duracao_minutos BETWEEN 1 AND 1440);
  END IF;
  IF NOT EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='alertas' AND COLUMN_NAME='checkin_id') THEN
    ALTER TABLE alertas ADD checkin_id BIGINT NULL, ADD CONSTRAINT fk_alerta_checkin FOREIGN KEY(checkin_id) REFERENCES checkins(id) ON DELETE RESTRICT, ADD INDEX idx_alerta_checkin(checkin_id);
  END IF;
END //
DELIMITER ;
CALL migrar_cuidar_acesso();
DROP PROCEDURE migrar_cuidar_acesso;
-- Política inicial de triagem (validar com fisioterapeuta): dor >= 8 urgente; 7 atenção.
UPDATE alertas a JOIN ocorrencias o ON o.id=a.ocorrencia_id
SET a.nivel_urgencia='Urgente' WHERE a.status='Pendente' AND o.tipo='Dor' AND o.intensidade_dor>=8;
INSERT INTO alertas(paciente_id,fisioterapeuta_id,nivel_urgencia,descricao,checkin_id,criado_em)
SELECT c.paciente_id,p.fisioterapeuta_id,IF(c.nivel_dor>=8,'Urgente','Atencao'),CONCAT('Dor registrada no check-in: ',c.nivel_dor,'/10. Revisão profissional necessária.'),c.id,c.criado_em
FROM checkins c JOIN pacientes p ON p.id=c.paciente_id
WHERE c.nivel_dor>=7 AND NOT EXISTS(SELECT 1 FROM alertas a WHERE a.checkin_id=c.id);
