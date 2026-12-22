-- Cuidar+ | Atualização do esquema consolidado anterior (12/12/2026).
-- MySQL 8.0.16+. Execute SOMENTE uma vez, após backup e homologação.
-- DDL provoca commits implícitos; não execute em um banco parcialmente migrado.
-- Para uma instalação nova, use instalacao_limpa.sql ou cuida_mais.sql.
USE cuidar_plus;
-- Entradas antigas continuam globais. O cadastro profissional novo exige
-- CREFITO pela API; registros antigos sem CREFITO são preservados.
ALTER TABLE exercicios
    DROP INDEX nome,
    ADD COLUMN fisioterapeuta_id INT NULL,
    ADD COLUMN exercicio_origem_id INT NULL,
    ADD COLUMN ativo BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN nome_ativo VARCHAR(100) GENERATED ALWAYS AS (IF(ativo,nome,NULL)) STORED,
    ADD COLUMN origem_ativa INT GENERATED ALWAYS AS (IF(ativo,exercicio_origem_id,NULL)) STORED,
    ADD UNIQUE KEY uk_exercicio_nome_ativo(fisioterapeuta_id,nome_ativo),
    ADD UNIQUE KEY uk_exercicio_origem_ativa(fisioterapeuta_id,origem_ativa),
    ADD FOREIGN KEY (fisioterapeuta_id) REFERENCES fisioterapeutas(id) ON DELETE RESTRICT,
    ADD FOREIGN KEY (exercicio_origem_id) REFERENCES exercicios(id) ON DELETE RESTRICT;

ALTER TABLE rotinas_itens
    MODIFY COLUMN series INT NULL DEFAULT NULL,
    MODIFY COLUMN repeticoes INT NULL DEFAULT NULL,
    ADD COLUMN duracao_segundos INT UNSIGNED NULL,
    ADD CONSTRAINT chk_rotina_item_segundos CHECK (duracao_segundos IS NULL OR duracao_segundos BETWEEN 1 AND 86400),
    ADD CONSTRAINT chk_rotina_item_parametros CHECK (repeticoes IS NOT NULL OR duracao_segundos IS NOT NULL OR duracao_minutos IS NOT NULL);
UPDATE rotinas_itens SET duracao_segundos=duracao_minutos*60 WHERE duracao_minutos IS NOT NULL;

ALTER TABLE checkins_itens
    MODIFY COLUMN snapshot_series INT NULL,
    MODIFY COLUMN snapshot_repeticoes INT NULL,
    ADD COLUMN snapshot_duracao_segundos INT UNSIGNED NULL;
-- Conversão derivada do snapshot anterior, sem alterar seus valores.
DROP TRIGGER IF EXISTS trg_checkins_itens_snapshot_imutavel;
UPDATE checkins_itens SET snapshot_duracao_segundos=snapshot_duracao_minutos*60 WHERE snapshot_duracao_minutos IS NOT NULL;

DELIMITER //
CREATE TRIGGER trg_exercicio_versao_imutavel
BEFORE UPDATE ON exercicios FOR EACH ROW
BEGIN
    IF NOT (NEW.nome <=> OLD.nome) OR NOT (NEW.descricao <=> OLD.descricao)
        OR NOT (NEW.categoria <=> OLD.categoria)
        OR NOT (NEW.fisioterapeuta_id <=> OLD.fisioterapeuta_id)
        OR NOT (NEW.exercicio_origem_id <=> OLD.exercicio_origem_id) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Crie uma nova versao do exercicio';
    END IF;
END //
CREATE TRIGGER trg_checkins_itens_snapshot_imutavel
BEFORE UPDATE ON checkins_itens FOR EACH ROW
BEGIN
    IF NOT (NEW.snapshot_nome <=> OLD.snapshot_nome)
       OR NOT (NEW.snapshot_series <=> OLD.snapshot_series)
       OR NOT (NEW.snapshot_repeticoes <=> OLD.snapshot_repeticoes)
       OR NOT (NEW.snapshot_duracao_minutos <=> OLD.snapshot_duracao_minutos)
       OR NOT (NEW.snapshot_duracao_segundos <=> OLD.snapshot_duracao_segundos)
       OR NOT (NEW.snapshot_reconstituido <=> OLD.snapshot_reconstituido) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Snapshot da prescricao nao pode ser alterado';
    END IF;
END //
DELIMITER ;
