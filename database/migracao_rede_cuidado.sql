USE cuidar_plus;
ALTER TABLE usuarios_domiciliares ADD equipe_paciente_id INT NULL UNIQUE, ADD versao_sessao INT NOT NULL DEFAULT 0;
ALTER TABLE vinculos_cuidado MODIFY papel ENUM('Paciente','Cuidador','Familiar') NOT NULL;
ALTER TABLE convites_cuidado MODIFY papel ENUM('Paciente','Cuidador','Familiar') NOT NULL;
ALTER TABLE checkins ADD autor_nome VARCHAR(100) NULL, ADD autor_telefone VARCHAR(20) NULL;
ALTER TABLE registros_medicamentos ADD autor_nome VARCHAR(100) NULL, ADD autor_telefone VARCHAR(20) NULL;
ALTER TABLE ocorrencias ADD autor_nome VARCHAR(100) NULL, ADD autor_telefone VARCHAR(20) NULL;
ALTER TABLE correcoes_checkins ADD autor_nome VARCHAR(100) NULL, ADD autor_telefone VARCHAR(20) NULL;
ALTER TABLE correcoes_medicamentos ADD autor_nome VARCHAR(100) NULL, ADD autor_telefone VARCHAR(20) NULL;
