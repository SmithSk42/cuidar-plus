-- Opcional, SOMENTE para quem aplicou a primeira versão da migração de identificações.
-- Backup e API parada. A FK simples anterior pode permanecer: a composta reforça o escopo.
USE cuidar_plus;
ALTER TABLE auditoria_identificacoes
 ADD CONSTRAINT fk_auditoria_ident_profissional_paciente
 FOREIGN KEY (fisioterapeuta_id,paciente_id) REFERENCES pacientes(fisioterapeuta_id,id) ON DELETE RESTRICT;
