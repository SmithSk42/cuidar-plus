-- Cuidar+ / MySQL 8. Execute UMA VEZ, no banco existente selecionado.
-- Pare a API e faça backup antes. DDL MySQL não é transacional.
-- Requer a estrutura consolidada anterior (inclusive migração de ocorrências).
ALTER TABLE rotinas
    MODIFY COLUMN status ENUM('Ativa','Concluida','Cancelada','Substituida') NOT NULL DEFAULT 'Ativa',
    ADD COLUMN rotina_origem_id INT NULL,
    ADD COLUMN versao INT UNSIGNED NOT NULL DEFAULT 1,
    ADD COLUMN revisao INT UNSIGNED NOT NULL DEFAULT 1;

-- Reconstrói as cadeias de versões já existentes, a partir de substituida_por.
CREATE TEMPORARY TABLE tmp_cuidar_versoes (id INT PRIMARY KEY, origem INT NOT NULL, versao INT UNSIGNED NOT NULL);
INSERT INTO tmp_cuidar_versoes (id, origem, versao)
WITH RECURSIVE cadeia AS (
    SELECT r.id, r.id AS origem, 1 AS versao, r.substituida_por, r.paciente_id
    FROM rotinas r WHERE NOT EXISTS (SELECT 1 FROM rotinas a WHERE a.substituida_por=r.id AND a.paciente_id=r.paciente_id)
    UNION ALL
    SELECT r.id, c.origem, c.versao+1, r.substituida_por, r.paciente_id
    FROM cadeia c JOIN rotinas r ON r.id=c.substituida_por AND r.paciente_id=c.paciente_id
)
SELECT id, origem, versao FROM cadeia;
UPDATE rotinas r JOIN tmp_cuidar_versoes v ON v.id=r.id SET r.rotina_origem_id=v.origem,r.versao=v.versao;
-- Em bases legadas com cadeias inválidas, confira registros não mapeados antes de prosseguir.
SELECT id,paciente_id,substituida_por FROM rotinas WHERE rotina_origem_id IS NULL;
UPDATE rotinas SET rotina_origem_id=id WHERE rotina_origem_id IS NULL;
DROP TEMPORARY TABLE tmp_cuidar_versoes;
ALTER TABLE rotinas
    ADD CONSTRAINT uk_rotina_origem_versao UNIQUE (rotina_origem_id,versao),
    ADD CONSTRAINT fk_rotina_origem_mesmo_paciente FOREIGN KEY (rotina_origem_id,paciente_id) REFERENCES rotinas(id,paciente_id) ON DELETE RESTRICT;

-- Mantém o período histórico e não encerra antes de um check-in já gravado.
UPDATE rotinas a JOIN rotinas b ON b.id=a.substituida_por AND b.paciente_id=a.paciente_id
LEFT JOIN (SELECT rotina_id,MAX(data_registro) AS ultimo FROM checkins GROUP BY rotina_id) c ON c.rotina_id=a.id
SET a.status='Substituida', a.data_fim=GREATEST(a.data_inicio,COALESCE(c.ultimo,a.data_inicio),LEAST(COALESCE(a.data_fim,DATE_SUB(b.data_inicio,INTERVAL 1 DAY)),DATE_SUB(b.data_inicio,INTERVAL 1 DAY)));

ALTER TABLE rotinas_itens ADD COLUMN ordem SMALLINT UNSIGNED NOT NULL DEFAULT 0;

ALTER TABLE checkins_itens
    ADD COLUMN snapshot_nome VARCHAR(100) NULL,
    ADD COLUMN snapshot_series INT NULL,
    ADD COLUMN snapshot_repeticoes INT NULL,
    ADD COLUMN snapshot_duracao_minutos SMALLINT UNSIGNED NULL,
    ADD COLUMN snapshot_reconstituido BOOLEAN NOT NULL DEFAULT FALSE;

-- Não é possível recuperar nomes antigos do catálogo que já tenham sido alterados.
-- Identifica estes snapshots como reconstruídos, não como capturados na data original.
UPDATE checkins_itens ci JOIN rotinas_itens ri ON ri.id=ci.rotina_item_id AND ri.rotina_id=ci.rotina_id
JOIN exercicios e ON e.id=ri.exercicio_id
SET ci.snapshot_nome=e.nome,ci.snapshot_series=ri.series,ci.snapshot_repeticoes=ri.repeticoes,
    ci.snapshot_duracao_minutos=ri.duracao_minutos,ci.snapshot_reconstituido=TRUE;
ALTER TABLE checkins_itens
    MODIFY COLUMN snapshot_nome VARCHAR(100) NOT NULL,
    MODIFY COLUMN snapshot_series INT NOT NULL,
    MODIFY COLUMN snapshot_repeticoes INT NOT NULL;

DELIMITER //
CREATE TRIGGER trg_checkins_itens_snapshot_imutavel
BEFORE UPDATE ON checkins_itens
FOR EACH ROW
BEGIN
    IF NOT (NEW.snapshot_nome <=> OLD.snapshot_nome)
       OR NOT (NEW.snapshot_series <=> OLD.snapshot_series)
       OR NOT (NEW.snapshot_repeticoes <=> OLD.snapshot_repeticoes)
       OR NOT (NEW.snapshot_duracao_minutos <=> OLD.snapshot_duracao_minutos)
       OR NOT (NEW.snapshot_reconstituido <=> OLD.snapshot_reconstituido) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Snapshot da prescricao nao pode ser alterado';
    END IF;
END //
DELIMITER ;
