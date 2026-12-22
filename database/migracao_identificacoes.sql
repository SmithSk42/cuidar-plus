USE cuidar_plus;
-- Executar uma vez, com backup e API parada. MySQL 8.

CREATE TABLE cuidadores_identificados (
 id INT AUTO_INCREMENT PRIMARY KEY, paciente_id INT NOT NULL,
 nome VARCHAR(100) NOT NULL, telefone VARCHAR(20) NOT NULL,
 unificado_em INT NULL, criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY uq_cuidador_paciente (id,paciente_id),
 INDEX idx_cuidador_telefone (paciente_id,telefone),
 FOREIGN KEY (paciente_id) REFERENCES pacientes(id) ON DELETE RESTRICT,
 FOREIGN KEY (unificado_em,paciente_id) REFERENCES cuidadores_identificados(id,paciente_id) ON DELETE RESTRICT
) ENGINE=InnoDB;
CREATE TABLE auditoria_identificacoes (
 id BIGINT AUTO_INCREMENT PRIMARY KEY, paciente_id INT NOT NULL,
 fisioterapeuta_id INT NOT NULL, recurso VARCHAR(80) NOT NULL, recurso_id BIGINT NOT NULL,
 motivo VARCHAR(250) NOT NULL, anterior JSON NOT NULL, novo JSON NOT NULL,
 criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY (paciente_id) REFERENCES pacientes(id) ON DELETE RESTRICT,
 FOREIGN KEY (fisioterapeuta_id,paciente_id) REFERENCES pacientes(fisioterapeuta_id,id) ON DELETE RESTRICT,
 INDEX idx_audit_ident (paciente_id,id)
) ENGINE=InnoDB;
ALTER TABLE checkins ADD COLUMN cuidador_id INT NULL, ADD FOREIGN KEY (cuidador_id,paciente_id) REFERENCES cuidadores_identificados(id,paciente_id) ON DELETE RESTRICT;
ALTER TABLE registros_medicamentos ADD COLUMN cuidador_id INT NULL, ADD FOREIGN KEY (cuidador_id,paciente_id) REFERENCES cuidadores_identificados(id,paciente_id) ON DELETE RESTRICT;
ALTER TABLE ocorrencias ADD COLUMN cuidador_id INT NULL, ADD FOREIGN KEY (cuidador_id,paciente_id) REFERENCES cuidadores_identificados(id,paciente_id) ON DELETE RESTRICT;
ALTER TABLE correcoes_checkins ADD COLUMN cuidador_id INT NULL, ADD FOREIGN KEY (cuidador_id) REFERENCES cuidadores_identificados(id) ON DELETE RESTRICT;
ALTER TABLE correcoes_medicamentos ADD COLUMN cuidador_id INT NULL, ADD FOREIGN KEY (cuidador_id) REFERENCES cuidadores_identificados(id) ON DELETE RESTRICT;
START TRANSACTION;
INSERT INTO cuidadores_identificados(paciente_id,nome,telefone)
 SELECT DISTINCT r.paciente_id,TRIM(r.autor_nome),CASE WHEN CHAR_LENGTH(REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) IN (10,11) THEN CONCAT('55',REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) ELSE REGEXP_REPLACE(r.autor_telefone,'[^0-9]','') END FROM checkins r
 WHERE r.autor_nome IS NOT NULL AND TRIM(r.autor_nome)<>'' AND r.autor_telefone IS NOT NULL AND (CASE WHEN CHAR_LENGTH(REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) IN (10,11) THEN CONCAT('55',REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) ELSE REGEXP_REPLACE(r.autor_telefone,'[^0-9]','') END) REGEXP '^55[0-9]{10,11}$'
 AND NOT EXISTS (SELECT 1 FROM cuidadores_identificados c WHERE c.paciente_id=r.paciente_id AND c.nome=TRIM(r.autor_nome) AND c.telefone=CASE WHEN CHAR_LENGTH(REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) IN (10,11) THEN CONCAT('55',REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) ELSE REGEXP_REPLACE(r.autor_telefone,'[^0-9]','') END);
 UPDATE checkins r JOIN cuidadores_identificados c ON c.paciente_id=r.paciente_id AND c.nome=TRIM(r.autor_nome) AND c.telefone=CASE WHEN CHAR_LENGTH(REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) IN (10,11) THEN CONCAT('55',REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) ELSE REGEXP_REPLACE(r.autor_telefone,'[^0-9]','') END SET r.cuidador_id=c.id WHERE r.cuidador_id IS NULL;
INSERT INTO cuidadores_identificados(paciente_id,nome,telefone)
 SELECT DISTINCT r.paciente_id,TRIM(r.autor_nome),CASE WHEN CHAR_LENGTH(REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) IN (10,11) THEN CONCAT('55',REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) ELSE REGEXP_REPLACE(r.autor_telefone,'[^0-9]','') END FROM registros_medicamentos r
 WHERE r.autor_nome IS NOT NULL AND TRIM(r.autor_nome)<>'' AND r.autor_telefone IS NOT NULL AND (CASE WHEN CHAR_LENGTH(REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) IN (10,11) THEN CONCAT('55',REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) ELSE REGEXP_REPLACE(r.autor_telefone,'[^0-9]','') END) REGEXP '^55[0-9]{10,11}$'
 AND NOT EXISTS (SELECT 1 FROM cuidadores_identificados c WHERE c.paciente_id=r.paciente_id AND c.nome=TRIM(r.autor_nome) AND c.telefone=CASE WHEN CHAR_LENGTH(REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) IN (10,11) THEN CONCAT('55',REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) ELSE REGEXP_REPLACE(r.autor_telefone,'[^0-9]','') END);
 UPDATE registros_medicamentos r JOIN cuidadores_identificados c ON c.paciente_id=r.paciente_id AND c.nome=TRIM(r.autor_nome) AND c.telefone=CASE WHEN CHAR_LENGTH(REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) IN (10,11) THEN CONCAT('55',REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) ELSE REGEXP_REPLACE(r.autor_telefone,'[^0-9]','') END SET r.cuidador_id=c.id WHERE r.cuidador_id IS NULL;
INSERT INTO cuidadores_identificados(paciente_id,nome,telefone)
 SELECT DISTINCT r.paciente_id,TRIM(r.autor_nome),CASE WHEN CHAR_LENGTH(REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) IN (10,11) THEN CONCAT('55',REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) ELSE REGEXP_REPLACE(r.autor_telefone,'[^0-9]','') END FROM ocorrencias r
 WHERE r.autor_nome IS NOT NULL AND TRIM(r.autor_nome)<>'' AND r.autor_telefone IS NOT NULL AND (CASE WHEN CHAR_LENGTH(REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) IN (10,11) THEN CONCAT('55',REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) ELSE REGEXP_REPLACE(r.autor_telefone,'[^0-9]','') END) REGEXP '^55[0-9]{10,11}$'
 AND NOT EXISTS (SELECT 1 FROM cuidadores_identificados c WHERE c.paciente_id=r.paciente_id AND c.nome=TRIM(r.autor_nome) AND c.telefone=CASE WHEN CHAR_LENGTH(REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) IN (10,11) THEN CONCAT('55',REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) ELSE REGEXP_REPLACE(r.autor_telefone,'[^0-9]','') END);
 UPDATE ocorrencias r JOIN cuidadores_identificados c ON c.paciente_id=r.paciente_id AND c.nome=TRIM(r.autor_nome) AND c.telefone=CASE WHEN CHAR_LENGTH(REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) IN (10,11) THEN CONCAT('55',REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) ELSE REGEXP_REPLACE(r.autor_telefone,'[^0-9]','') END SET r.cuidador_id=c.id WHERE r.cuidador_id IS NULL;
INSERT INTO cuidadores_identificados(paciente_id,nome,telefone)
 SELECT DISTINCT p.paciente_id,TRIM(r.autor_nome),CASE WHEN CHAR_LENGTH(REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) IN (10,11) THEN CONCAT('55',REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) ELSE REGEXP_REPLACE(r.autor_telefone,'[^0-9]','') END FROM correcoes_checkins r JOIN checkins p ON p.id=r.checkin_id
 WHERE r.autor_nome IS NOT NULL AND TRIM(r.autor_nome)<>'' AND r.autor_telefone IS NOT NULL AND (CASE WHEN CHAR_LENGTH(REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) IN (10,11) THEN CONCAT('55',REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) ELSE REGEXP_REPLACE(r.autor_telefone,'[^0-9]','') END) REGEXP '^55[0-9]{10,11}$'
 AND NOT EXISTS (SELECT 1 FROM cuidadores_identificados c WHERE c.paciente_id=p.paciente_id AND c.nome=TRIM(r.autor_nome) AND c.telefone=CASE WHEN CHAR_LENGTH(REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) IN (10,11) THEN CONCAT('55',REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) ELSE REGEXP_REPLACE(r.autor_telefone,'[^0-9]','') END);
 UPDATE correcoes_checkins r JOIN checkins p ON p.id=r.checkin_id JOIN cuidadores_identificados c ON c.paciente_id=p.paciente_id AND c.nome=TRIM(r.autor_nome) AND c.telefone=CASE WHEN CHAR_LENGTH(REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) IN (10,11) THEN CONCAT('55',REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) ELSE REGEXP_REPLACE(r.autor_telefone,'[^0-9]','') END SET r.cuidador_id=c.id WHERE r.cuidador_id IS NULL;
INSERT INTO cuidadores_identificados(paciente_id,nome,telefone)
 SELECT DISTINCT p.paciente_id,TRIM(r.autor_nome),CASE WHEN CHAR_LENGTH(REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) IN (10,11) THEN CONCAT('55',REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) ELSE REGEXP_REPLACE(r.autor_telefone,'[^0-9]','') END FROM correcoes_medicamentos r JOIN registros_medicamentos p ON p.id=r.registro_medicamento_id
 WHERE r.autor_nome IS NOT NULL AND TRIM(r.autor_nome)<>'' AND r.autor_telefone IS NOT NULL AND (CASE WHEN CHAR_LENGTH(REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) IN (10,11) THEN CONCAT('55',REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) ELSE REGEXP_REPLACE(r.autor_telefone,'[^0-9]','') END) REGEXP '^55[0-9]{10,11}$'
 AND NOT EXISTS (SELECT 1 FROM cuidadores_identificados c WHERE c.paciente_id=p.paciente_id AND c.nome=TRIM(r.autor_nome) AND c.telefone=CASE WHEN CHAR_LENGTH(REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) IN (10,11) THEN CONCAT('55',REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) ELSE REGEXP_REPLACE(r.autor_telefone,'[^0-9]','') END);
 UPDATE correcoes_medicamentos r JOIN registros_medicamentos p ON p.id=r.registro_medicamento_id JOIN cuidadores_identificados c ON c.paciente_id=p.paciente_id AND c.nome=TRIM(r.autor_nome) AND c.telefone=CASE WHEN CHAR_LENGTH(REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) IN (10,11) THEN CONCAT('55',REGEXP_REPLACE(r.autor_telefone,'[^0-9]','')) ELSE REGEXP_REPLACE(r.autor_telefone,'[^0-9]','') END SET r.cuidador_id=c.id WHERE r.cuidador_id IS NULL;
COMMIT;
