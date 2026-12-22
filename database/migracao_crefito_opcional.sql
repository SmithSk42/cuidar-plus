-- Executar no banco existente. Preserva contas e registros anteriores.
USE cuidar_plus;
ALTER TABLE fisioterapeutas MODIFY COLUMN crefito VARCHAR(30) NULL;
