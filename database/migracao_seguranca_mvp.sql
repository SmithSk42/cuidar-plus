-- Executar uma vez no banco existente, após backup. MySQL 8.
USE cuidar_plus;
-- O índice global no SQL original chama-se email. Confirme com SHOW INDEX FROM pacientes.
ALTER TABLE pacientes DROP INDEX email,
 ADD CONSTRAINT uk_paciente_profissional_email UNIQUE (fisioterapeuta_id, email);
