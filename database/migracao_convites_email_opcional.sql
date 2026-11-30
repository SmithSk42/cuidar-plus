-- Cuidar+: selecione o banco usado pelo backend antes de executar.
-- Requer a tabela convites_profissionais da migração anterior.
-- Preserva todos os convites e contas. NULL significa convite sem e-mail vinculado.
ALTER TABLE convites_profissionais
    MODIFY COLUMN email VARCHAR(150) NULL DEFAULT NULL;
