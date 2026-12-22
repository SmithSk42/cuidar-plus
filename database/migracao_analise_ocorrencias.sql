-- Reconstruída a partir do esquema consolidado. Somente para versões anteriores
-- à análise de ocorrências. Não executar em instalações atuais.
USE cuidar_plus;
ALTER TABLE ocorrencias
    ADD COLUMN gerada_por_alerta BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN descricao_analise VARCHAR(1000) NULL,
    ADD COLUMN analisado_em DATETIME NULL,
    ADD COLUMN descricao_encerramento VARCHAR(1000) NULL,
    ADD COLUMN encerrado_em DATETIME NULL;
ALTER TABLE alertas ADD COLUMN ocorrencia_id BIGINT NULL,
    ADD CONSTRAINT fk_alerta_ocorrencia FOREIGN KEY (ocorrencia_id) REFERENCES ocorrencias(id) ON DELETE RESTRICT;
DELIMITER //
CREATE PROCEDURE migrar_alertas_ocorrencias()
BEGIN
    DECLARE fim BOOLEAN DEFAULT FALSE;
    DECLARE v_alerta BIGINT;
    DECLARE v_ocorrencia BIGINT;
    DECLARE cur CURSOR FOR SELECT a.id FROM alertas a WHERE a.status='Pendente' AND a.ocorrencia_id IS NULL;
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET fim=TRUE;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION BEGIN ROLLBACK; RESIGNAL; END;
    START TRANSACTION;
    OPEN cur;
    leitura: LOOP
        FETCH cur INTO v_alerta;
        IF fim THEN LEAVE leitura; END IF;
        INSERT INTO ocorrencias (paciente_id,fisioterapeuta_id,tipo,descricao,ocorrido_em,origem_registro,gerada_por_alerta)
        SELECT paciente_id,fisioterapeuta_id,'Outro',descricao,criado_em,'Profissional',TRUE
        FROM alertas WHERE id=v_alerta AND status='Pendente' AND ocorrencia_id IS NULL;
        IF ROW_COUNT()=1 THEN
            SET v_ocorrencia=LAST_INSERT_ID();
            UPDATE alertas SET ocorrencia_id=v_ocorrencia WHERE id=v_alerta AND ocorrencia_id IS NULL;
        END IF;
    END LOOP;
    CLOSE cur;
    COMMIT;
END //
DELIMITER ;
CALL migrar_alertas_ocorrencias();
DROP PROCEDURE migrar_alertas_ocorrencias;
