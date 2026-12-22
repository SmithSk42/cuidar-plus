-- ============================================================================
-- CUIDAR+ | ESQUEMA CONSOLIDADO COMPLETO (INSTALAÇÃO NOVA / DESENVOLVIMENTO)
-- MySQL 8.0.16+ | Todas as migrações já integradas neste arquivo.
-- CUIDADO: DROP DATABASE APAGA TODAS AS CONTAS, DADOS E CONVITES ANTERIORES.
-- NUNCA EXECUTAR SOBRE DADOS REAIS / PRODUÇÃO.
-- ============================================================================

DROP DATABASE IF EXISTS cuidar_plus;

CREATE DATABASE cuidar_plus
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE cuidar_plus;

-- ==========================================
-- 1. PROFISSIONAIS E PACIENTES (DOMÍNIO BASE)
-- ==========================================

CREATE TABLE fisioterapeutas (
    versao_sessao INT NOT NULL DEFAULT 0,
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    crefito VARCHAR(30) NOT NULL UNIQUE,
    email VARCHAR(150) NOT NULL UNIQUE,
    senha_hash VARCHAR(255) NOT NULL,
    perfil ENUM('Fisioterapeuta') NOT NULL DEFAULT 'Fisioterapeuta',
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE convites_profissionais (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(150) NULL DEFAULT NULL,
    token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expira_em DATETIME NOT NULL,
    usado_em DATETIME NULL,
    revogado_em DATETIME NULL,
    fisioterapeuta_id INT NULL,
    CONSTRAINT fk_convite_profissional_conta FOREIGN KEY (fisioterapeuta_id)
        REFERENCES fisioterapeutas(id) ON DELETE RESTRICT,
    INDEX idx_convites_profissionais_email (email),
    CONSTRAINT chk_convite_profissional_estado CHECK (usado_em IS NULL OR revogado_em IS NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE pacientes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    fisioterapeuta_id INT NOT NULL,
    nome VARCHAR(100) NOT NULL,
    data_nascimento DATE NOT NULL,
    nome_preferido VARCHAR(100) NULL,
    medico_acompanhante VARCHAR(150) NULL,
    objetivo_geral VARCHAR(500) NULL,
    email VARCHAR(150) NULL,
    telefone VARCHAR(20),
    patologia_principal VARCHAR(100) NOT NULL,

    -- Contato de emergência para o botão "Contatar Família"
    nome_familiar VARCHAR(100),
    telefone_familiar VARCHAR(20),

    -- Campo desnormalizado para performance na Dashboard (Atualizado via Trigger)
    data_ultimo_checkin DATETIME NULL,

    status ENUM('Ativo', 'Inativo', 'Alta') NOT NULL DEFAULT 'Ativo',
    observacoes_cadastro VARCHAR(500) NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT uk_paciente_profissional_email UNIQUE (fisioterapeuta_id, email),
    CONSTRAINT uk_paciente_profissional UNIQUE (fisioterapeuta_id, id),
    CONSTRAINT fk_paciente_fisioterapeuta
        FOREIGN KEY (fisioterapeuta_id)
        REFERENCES fisioterapeutas(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ==========================================
-- 2. CATÁLOGO E PRESCRIÇÕES (ROTINAS)
-- ==========================================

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

CREATE TABLE recuperacoes_senha (
 id BIGINT AUTO_INCREMENT PRIMARY KEY, perfil ENUM('profissional','domiciliar') NOT NULL,
 usuario_id INT NOT NULL, token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
 expira_em DATETIME NOT NULL, usado_em DATETIME NULL, versao_sessao INT NOT NULL,
 profissional_id INT NULL, paciente_id INT NULL,
 INDEX idx_recuperacao_conta(perfil,usuario_id),
 FOREIGN KEY(profissional_id,paciente_id) REFERENCES pacientes(fisioterapeuta_id,id)
) ENGINE=InnoDB;
CREATE TABLE exercicios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    descricao VARCHAR(255) NOT NULL,
    categoria ENUM('Alongamento', 'Fortalecimento', 'Mobilidade', 'Respiratorio', 'Outros') NOT NULL,
    fisioterapeuta_id INT NULL COMMENT 'NULL = catálogo compartilhado',
    exercicio_origem_id INT NULL,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    nome_ativo VARCHAR(100) GENERATED ALWAYS AS (IF(ativo,nome,NULL)) STORED,
    origem_ativa INT GENERATED ALWAYS AS (IF(ativo,exercicio_origem_id,NULL)) STORED,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_exercicio_nome_ativo (fisioterapeuta_id,nome_ativo),
    UNIQUE KEY uk_exercicio_origem_ativa (fisioterapeuta_id,origem_ativa),
    FOREIGN KEY (fisioterapeuta_id) REFERENCES fisioterapeutas(id) ON DELETE RESTRICT,
    FOREIGN KEY (exercicio_origem_id) REFERENCES exercicios(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE rotinas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    paciente_id INT NOT NULL,
    fisioterapeuta_id INT NOT NULL,
    titulo VARCHAR(100) NOT NULL,
    data_inicio DATE NOT NULL,
    data_fim DATE NULL,
    status ENUM('Ativa', 'Concluida', 'Cancelada', 'Substituida', 'Suspensa', 'Encerrada') NOT NULL DEFAULT 'Ativa',
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    dias_semana SET('Seg','Ter','Qua','Qui','Sex','Sab','Dom') NULL COMMENT 'NULL = todos os dias; na API atual, rotinas sao diarias',
    substituida_por INT NULL,
    rotina_origem_id INT NULL,
    versao INT UNSIGNED NOT NULL DEFAULT 1,
    revisao INT UNSIGNED NOT NULL DEFAULT 1,
    CONSTRAINT uk_rotina_origem_versao UNIQUE (rotina_origem_id, versao),
    CONSTRAINT fk_rotina_origem_mesmo_paciente FOREIGN KEY (rotina_origem_id, paciente_id)
        REFERENCES rotinas(id, paciente_id) ON DELETE RESTRICT,

    CONSTRAINT uk_rotina_id_paciente UNIQUE (id, paciente_id),
    CONSTRAINT chk_rotina_datas CHECK (data_fim IS NULL OR data_fim >= data_inicio),

    CONSTRAINT fk_rotina_paciente
        FOREIGN KEY (paciente_id)
        REFERENCES pacientes(id) ON DELETE RESTRICT,

    CONSTRAINT fk_rotina_fisioterapeuta
        FOREIGN KEY (fisioterapeuta_id)
        REFERENCES fisioterapeutas(id) ON DELETE RESTRICT,

    CONSTRAINT fk_rotina_profissional_paciente
        FOREIGN KEY (fisioterapeuta_id, paciente_id)
        REFERENCES pacientes(fisioterapeuta_id, id) ON DELETE RESTRICT,

    CONSTRAINT fk_rotina_sucessora
        FOREIGN KEY (substituida_por)
        REFERENCES rotinas(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE rotinas_interrupcoes (
 id INT AUTO_INCREMENT PRIMARY KEY,
 rotina_id INT NOT NULL,
 tipo ENUM('Suspensao','Encerramento') NOT NULL,
 motivo VARCHAR(100) NOT NULL,
 observacoes VARCHAR(1000) NULL,
 inicio DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 retomada_em DATETIME NULL,
 INDEX idx_interrupcao_rotina (rotina_id,inicio,retomada_em),
 FOREIGN KEY (rotina_id) REFERENCES rotinas(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE rotinas_itens (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    rotina_id INT NOT NULL,
    exercicio_id INT NOT NULL,
    series INT NULL DEFAULT NULL CHECK (series BETWEEN 1 AND 50),
    repeticoes INT NULL DEFAULT NULL CHECK (repeticoes BETWEEN 1 AND 1000),
    duracao_minutos SMALLINT UNSIGNED NULL, -- compatibilidade com dados anteriores
    duracao_segundos INT UNSIGNED NULL,
    ordem SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    observacoes VARCHAR(150) NULL,
    dias_semana SET('Seg','Ter','Qua','Qui','Sex','Sab','Dom') NULL COMMENT 'NULL = todos os dias',

    CONSTRAINT chk_rotina_item_duracao CHECK (duracao_minutos IS NULL OR duracao_minutos BETWEEN 1 AND 1440),
    CONSTRAINT chk_rotina_item_segundos CHECK (duracao_segundos IS NULL OR duracao_segundos BETWEEN 1 AND 86400),
    CONSTRAINT chk_rotina_item_parametros CHECK (repeticoes IS NOT NULL OR duracao_segundos IS NOT NULL OR duracao_minutos IS NOT NULL),
    CONSTRAINT uk_rotina_exercicio UNIQUE (rotina_id, exercicio_id),
    CONSTRAINT uk_item_id_rotina UNIQUE (id, rotina_id),

    CONSTRAINT fk_item_rotina
        FOREIGN KEY (rotina_id)
        REFERENCES rotinas(id) ON DELETE CASCADE,

    CONSTRAINT fk_item_exercicio
        FOREIGN KEY (exercicio_id)
        REFERENCES exercicios(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ==========================================
-- 3. ACESSO DOMICILIAR, CONVITES E CHECK-INS
-- ==========================================

CREATE TABLE usuarios_domiciliares (
    equipe_paciente_id INT NULL UNIQUE,
    versao_sessao INT NOT NULL DEFAULT 0,
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    senha_hash VARCHAR(255) NOT NULL,
    modo ENUM('Conta','Dispositivo') NOT NULL DEFAULT 'Conta',
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE vinculos_cuidado (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL,
    paciente_id INT NOT NULL,
    papel ENUM('Paciente','Cuidador','Familiar') NOT NULL,
    status ENUM('Ativo','Revogado') NOT NULL DEFAULT 'Ativo',
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revogado_em DATETIME NULL,
    pode_registrar BOOLEAN NOT NULL DEFAULT TRUE,
    pode_ver_medicamentos BOOLEAN NOT NULL DEFAULT TRUE,
    pode_ver_evolucao BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uk_vinculo_usuario_paciente UNIQUE (usuario_id, paciente_id),
    CONSTRAINT fk_vinculo_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios_domiciliares(id) ON DELETE RESTRICT,
    CONSTRAINT fk_vinculo_paciente FOREIGN KEY (paciente_id) REFERENCES pacientes(id) ON DELETE RESTRICT,
    INDEX idx_vinculo_paciente (paciente_id, status)
) ENGINE=InnoDB;

CREATE TABLE convites_cuidado (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    paciente_id INT NOT NULL,
    fisioterapeuta_id INT NOT NULL,
    nome_convidado VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL,
    papel ENUM('Paciente','Cuidador','Familiar') NOT NULL,
    modo ENUM('Conta','Dispositivo') NOT NULL DEFAULT 'Conta',
    token_hash CHAR(64) NOT NULL UNIQUE,
    token_cifrado VARCHAR(255) NULL,
    autorizado_por VARCHAR(100) NOT NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expira_em DATETIME NOT NULL,
    usado_em DATETIME NULL,
    revogado_em DATETIME NULL,
    CONSTRAINT fk_convite_paciente FOREIGN KEY (paciente_id) REFERENCES pacientes(id) ON DELETE RESTRICT,
    CONSTRAINT fk_convite_profissional FOREIGN KEY (fisioterapeuta_id) REFERENCES fisioterapeutas(id) ON DELETE RESTRICT,
    CONSTRAINT fk_convite_profissional_paciente FOREIGN KEY (fisioterapeuta_id, paciente_id)
        REFERENCES pacientes(fisioterapeuta_id, id) ON DELETE RESTRICT,
    INDEX idx_convite_paciente (paciente_id, criado_em)
) ENGINE=InnoDB;

CREATE TABLE checkins (
    autor_nome VARCHAR(100) NULL, autor_telefone VARCHAR(20) NULL,
    cuidador_id INT NULL,
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    paciente_id INT NOT NULL,
    rotina_id INT NOT NULL,
    registrado_por_usuario_id INT NULL,
    origem_registro ENUM('Aplicativo','Profissional','Telefone','Papel','WhatsApp') NOT NULL DEFAULT 'Aplicativo',
    data_registro DATE NOT NULL,
    nivel_dor INT NOT NULL,
    observacoes_paciente VARCHAR(255) NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    relatado_em DATETIME NULL,
    chave_requisicao CHAR(36) NULL,
    CONSTRAINT uk_checkin_chave UNIQUE (registrado_por_usuario_id, chave_requisicao),
    -- Cada rotina admite somente um check-in por dia para o mesmo paciente.
    CONSTRAINT uk_checkin_rotina_dia UNIQUE (paciente_id, rotina_id, data_registro),
    CONSTRAINT uk_checkin_id_rotina UNIQUE (id, rotina_id),
    CONSTRAINT chk_nivel_dor CHECK (nivel_dor BETWEEN 0 AND 10),
    CONSTRAINT fk_checkin_paciente FOREIGN KEY (paciente_id) REFERENCES pacientes(id) ON DELETE RESTRICT,
    CONSTRAINT fk_checkin_rotina FOREIGN KEY (rotina_id) REFERENCES rotinas(id) ON DELETE RESTRICT,
    CONSTRAINT fk_checkin_rotina_do_paciente FOREIGN KEY (rotina_id, paciente_id)
        REFERENCES rotinas(id, paciente_id) ON DELETE RESTRICT,
    CONSTRAINT fk_checkin_usuario FOREIGN KEY (registrado_por_usuario_id)
        REFERENCES usuarios_domiciliares(id) ON DELETE RESTRICT,
    FOREIGN KEY (cuidador_id,paciente_id) REFERENCES cuidadores_identificados(id,paciente_id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE checkins_itens (
    checkin_id BIGINT NOT NULL,
    rotina_item_id BIGINT NOT NULL,
    rotina_id INT NOT NULL,
    concluido BOOLEAN NOT NULL DEFAULT FALSE,
    resultado ENUM('Realizado','Parcial','Nao_Realizado') NULL,
    motivo_nao_realizacao VARCHAR(150) NULL,
    snapshot_nome VARCHAR(100) NOT NULL,
    snapshot_series INT NULL,
    snapshot_repeticoes INT NULL,
    snapshot_duracao_minutos SMALLINT UNSIGNED NULL,
    snapshot_duracao_segundos INT UNSIGNED NULL,
    snapshot_reconstituido BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (checkin_id, rotina_item_id),
    CONSTRAINT fk_checkin_item_checkin FOREIGN KEY (checkin_id) REFERENCES checkins(id) ON DELETE CASCADE,
    CONSTRAINT fk_checkin_item_rotina_item FOREIGN KEY (rotina_item_id) REFERENCES rotinas_itens(id) ON DELETE RESTRICT,
    CONSTRAINT fk_checkin_item_mesma_rotina FOREIGN KEY (checkin_id, rotina_id)
        REFERENCES checkins(id, rotina_id) ON DELETE CASCADE,
    CONSTRAINT fk_exercicio_item_mesma_rotina FOREIGN KEY (rotina_item_id, rotina_id)
        REFERENCES rotinas_itens(id, rotina_id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ==========================================
-- 4. ALERTAS E AGENDA
-- ==========================================

CREATE TABLE alertas (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    paciente_id INT NOT NULL,
    fisioterapeuta_id INT NOT NULL,
    checkin_id BIGINT NULL,
    nivel_urgencia ENUM('Urgente', 'Atencao', 'Info') NOT NULL,
    descricao VARCHAR(200) NOT NULL,
    status ENUM('Pendente', 'Resolvido', 'Ignorado') NOT NULL DEFAULT 'Pendente',
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolvido_em DATETIME NULL,
    visto_em DATETIME NULL,
    comentario_resolucao VARCHAR(500) NULL,
    CONSTRAINT fk_alerta_paciente
        FOREIGN KEY (paciente_id)
        REFERENCES pacientes(id) ON DELETE RESTRICT,
    CONSTRAINT fk_alerta_fisioterapeuta
        FOREIGN KEY (fisioterapeuta_id)
        REFERENCES fisioterapeutas(id) ON DELETE RESTRICT,
    CONSTRAINT fk_alerta_profissional_paciente
        FOREIGN KEY (fisioterapeuta_id, paciente_id)
        REFERENCES pacientes(fisioterapeuta_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_alerta_checkin
        FOREIGN KEY (checkin_id)
        REFERENCES checkins(id) ON DELETE RESTRICT,
    INDEX idx_alerta_checkin (checkin_id)
) ENGINE=InnoDB;

CREATE TABLE agendamentos (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    fisioterapeuta_id INT NOT NULL,
    paciente_id INT NOT NULL,
    data_hora_inicio DATETIME NOT NULL,
    data_hora_fim DATETIME NOT NULL,
    modalidade ENUM('Presencial', 'Online') NOT NULL DEFAULT 'Presencial',
    status ENUM('Agendado', 'Realizado', 'Cancelado', 'Faltou') NOT NULL DEFAULT 'Agendado',

    CONSTRAINT chk_agendamento_datas CHECK (data_hora_fim > data_hora_inicio),

    CONSTRAINT fk_agenda_fisio
        FOREIGN KEY (fisioterapeuta_id)
        REFERENCES fisioterapeutas(id) ON DELETE RESTRICT,

    CONSTRAINT fk_agenda_paciente
        FOREIGN KEY (paciente_id)
        REFERENCES pacientes(id) ON DELETE CASCADE,
    CONSTRAINT fk_agenda_profissional_paciente
        FOREIGN KEY (fisioterapeuta_id, paciente_id)
        REFERENCES pacientes(fisioterapeuta_id, id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ============================================================================
-- 5. MÓDULOS COMPLEMENTARES (METAS, MEDICAMENTOS, OCORRÊNCIAS, NOTIFICAÇÕES)
-- ============================================================================

-- Objetivos clínicos funcionais: NÃO substituem prontuário oficial.
CREATE TABLE metas_funcionais (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    paciente_id INT NOT NULL,
    fisioterapeuta_id INT NOT NULL,
    descricao VARCHAR(500) NOT NULL,
    prazo ENUM('Curto','Medio','Longo') NOT NULL,
    data_inicio DATE NOT NULL,
    data_prevista DATE NULL,
    status ENUM('Em_Andamento','Alcancada','Cancelada') NOT NULL DEFAULT 'Em_Andamento',
    observacoes VARCHAR(500) NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CHECK (data_prevista IS NULL OR data_prevista >= data_inicio),
    FOREIGN KEY (fisioterapeuta_id, paciente_id) REFERENCES pacientes(fisioterapeuta_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (paciente_id) REFERENCES pacientes(id) ON DELETE RESTRICT,
    INDEX idx_metas_paciente (paciente_id, status)
) ENGINE=InnoDB;

CREATE TABLE evolucoes_metas (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    meta_id BIGINT NOT NULL,
    fisioterapeuta_id INT NOT NULL,
    data_avaliacao DATE NOT NULL,
    descricao VARCHAR(1000) NOT NULL,
    nivel_progresso TINYINT UNSIGNED NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (nivel_progresso IS NULL OR nivel_progresso <= 100),
    FOREIGN KEY (meta_id) REFERENCES metas_funcionais(id) ON DELETE RESTRICT,
    FOREIGN KEY (fisioterapeuta_id) REFERENCES fisioterapeutas(id) ON DELETE RESTRICT,
    INDEX idx_evolucoes_meta (meta_id, data_avaliacao)
) ENGINE=InnoDB;

-- Informações clínicas de uso restrito; API deve checar profissional autorizado.
CREATE TABLE anotacoes_restritas (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    paciente_id INT NOT NULL,
    fisioterapeuta_id INT NOT NULL,
    categoria ENUM('Clinica','Psicologica','Intima','Outras') NOT NULL,
    conteudo TEXT NOT NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (fisioterapeuta_id, paciente_id) REFERENCES pacientes(fisioterapeuta_id, id) ON DELETE RESTRICT,
    INDEX idx_anotacoes_paciente (paciente_id, criado_em)
) ENGINE=InnoDB;

-- Dados de medicamentos apenas para acompanhamento de prescrições existentes.
CREATE TABLE medicamentos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(150) NOT NULL,
    apresentacao VARCHAR(120) NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_medicamento_nome_apresentacao (nome, apresentacao)
) ENGINE=InnoDB;

CREATE TABLE medicamentos_pacientes (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    paciente_id INT NOT NULL,
    medicamento_id INT NOT NULL,
    registrado_por_fisioterapeuta_id INT NOT NULL,
    prescritor_nome VARCHAR(150) NOT NULL,
    referencia_prescricao VARCHAR(200) NULL,
    orientacao_prescrita VARCHAR(500) NOT NULL,
    dose_informada VARCHAR(100) NOT NULL,
    via_administracao VARCHAR(80) NOT NULL,
    frequencia_texto VARCHAR(120) NOT NULL,
    data_inicio DATE NOT NULL,
    data_fim DATE NULL,
    status ENUM('Ativo','Encerrado','Suspenso') NOT NULL DEFAULT 'Ativo',
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_medicamento_paciente_id (id, paciente_id),
    CHECK (data_fim IS NULL OR data_fim >= data_inicio),
    FOREIGN KEY (paciente_id) REFERENCES pacientes(id) ON DELETE RESTRICT,
    FOREIGN KEY (medicamento_id) REFERENCES medicamentos(id) ON DELETE RESTRICT,
    FOREIGN KEY (registrado_por_fisioterapeuta_id, paciente_id) REFERENCES pacientes(fisioterapeuta_id, id) ON DELETE RESTRICT,
    INDEX idx_prescricoes_paciente (paciente_id, status)
) ENGINE=InnoDB;

CREATE TABLE horarios_medicamentos (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    medicamento_paciente_id BIGINT NOT NULL,
    horario TIME NOT NULL,
    dias_semana SET('Seg','Ter','Qua','Qui','Sex','Sab','Dom') NULL COMMENT 'NULL = diariamente',
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE KEY uk_horario_por_prescricao (medicamento_paciente_id, horario),
    UNIQUE KEY uk_horario_id_prescricao (id, medicamento_paciente_id),
    FOREIGN KEY (medicamento_paciente_id) REFERENCES medicamentos_pacientes(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE rotinas_medicamentos (
    rotina_id INT NOT NULL,
    medicamento_paciente_id BIGINT NOT NULL,
    paciente_id INT NOT NULL,
    PRIMARY KEY (rotina_id, medicamento_paciente_id),
    CONSTRAINT fk_rotina_medicamento_mesmo_paciente
        FOREIGN KEY (rotina_id, paciente_id) REFERENCES rotinas(id, paciente_id) ON DELETE RESTRICT,
    CONSTRAINT fk_medicamento_prescricao_mesmo_paciente
        FOREIGN KEY (medicamento_paciente_id, paciente_id) REFERENCES medicamentos_pacientes(id, paciente_id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE registros_medicamentos (
    autor_nome VARCHAR(100) NULL, autor_telefone VARCHAR(20) NULL,
    cuidador_id INT NULL,
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    horario_id BIGINT NOT NULL,
    medicamento_paciente_id BIGINT NOT NULL,
    paciente_id INT NOT NULL,
    data_programada DATE NOT NULL,
    horario_programado TIME NOT NULL,
    situacao ENUM('Administrado','Nao_Administrado','Adiado') NOT NULL,
    data_hora_real DATETIME NULL,
    usuario_domiciliar_id INT NULL,
    fisioterapeuta_id INT NULL,
    origem_registro ENUM('Aplicativo','Profissional','Telefone','Papel','WhatsApp') NOT NULL DEFAULT 'Aplicativo',
    observacoes VARCHAR(500) NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_registro_horario_data (horario_id, data_programada),
    CHECK ((situacao <> 'Administrado') OR data_hora_real IS NOT NULL),
    FOREIGN KEY (horario_id, medicamento_paciente_id) REFERENCES horarios_medicamentos(id, medicamento_paciente_id) ON DELETE RESTRICT,
    FOREIGN KEY (medicamento_paciente_id, paciente_id) REFERENCES medicamentos_pacientes(id, paciente_id) ON DELETE RESTRICT,
    FOREIGN KEY (usuario_domiciliar_id, paciente_id) REFERENCES vinculos_cuidado(usuario_id, paciente_id) ON DELETE RESTRICT,
    FOREIGN KEY (fisioterapeuta_id, paciente_id) REFERENCES pacientes(fisioterapeuta_id, id) ON DELETE RESTRICT,
    INDEX idx_registros_medicamento_paciente (paciente_id, data_programada),
    FOREIGN KEY (cuidador_id,paciente_id) REFERENCES cuidadores_identificados(id,paciente_id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE ocorrencias (
    autor_nome VARCHAR(100) NULL, autor_telefone VARCHAR(20) NULL,
    cuidador_id INT NULL,
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    paciente_id INT NOT NULL,
    usuario_domiciliar_id INT NULL,
    fisioterapeuta_id INT NULL,
    tipo ENUM('Queda','Febre','Dor','Sintoma_Atipico','Outro','Exercicio','Medicamento') NOT NULL,
    intensidade_dor TINYINT UNSIGNED NULL,
    descricao VARCHAR(1000) NOT NULL,
    ocorrido_em DATETIME NOT NULL,
    origem_registro ENUM('Aplicativo','Profissional','Telefone','Papel','WhatsApp') NOT NULL DEFAULT 'Aplicativo',
    status ENUM('Novo','Em_Analise','Encerrado') NOT NULL DEFAULT 'Novo',
    gerada_por_alerta BOOLEAN NOT NULL DEFAULT FALSE,
    descricao_analise VARCHAR(1000) NULL,
    analisado_em DATETIME NULL,
    descricao_encerramento VARCHAR(1000) NULL,
    encerrado_em DATETIME NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_ocorrencia_intensidade CHECK (intensidade_dor IS NULL OR intensidade_dor BETWEEN 0 AND 10),
    CHECK (usuario_domiciliar_id IS NOT NULL OR fisioterapeuta_id IS NOT NULL),
    FOREIGN KEY (paciente_id) REFERENCES pacientes(id) ON DELETE RESTRICT,
    FOREIGN KEY (usuario_domiciliar_id, paciente_id) REFERENCES vinculos_cuidado(usuario_id, paciente_id) ON DELETE RESTRICT,
    FOREIGN KEY (fisioterapeuta_id, paciente_id) REFERENCES pacientes(fisioterapeuta_id, id) ON DELETE RESTRICT,
    INDEX idx_ocorrencias_paciente (paciente_id, ocorrido_em),
    INDEX idx_ocorrencias_status (status, criado_em),
    FOREIGN KEY (cuidador_id,paciente_id) REFERENCES cuidadores_identificados(id,paciente_id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Histórico imutável de correções efetuadas no portal domiciliar.
CREATE TABLE correcoes_checkins (
    autor_nome VARCHAR(100) NULL, autor_telefone VARCHAR(20) NULL,
    cuidador_id INT NULL,
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    checkin_id BIGINT NOT NULL,
    usuario_domiciliar_id INT NOT NULL,
    motivo VARCHAR(250) NOT NULL,
    dados_anteriores JSON NOT NULL,
    dados_novos JSON NOT NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (checkin_id) REFERENCES checkins(id) ON DELETE RESTRICT,
    FOREIGN KEY (usuario_domiciliar_id) REFERENCES usuarios_domiciliares(id) ON DELETE RESTRICT,
    INDEX idx_correcao_checkin (checkin_id, criado_em),
    FOREIGN KEY (cuidador_id) REFERENCES cuidadores_identificados(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE correcoes_medicamentos (
    autor_nome VARCHAR(100) NULL, autor_telefone VARCHAR(20) NULL,
    cuidador_id INT NULL,
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    registro_medicamento_id BIGINT NOT NULL,
    usuario_domiciliar_id INT NOT NULL,
    motivo VARCHAR(250) NOT NULL,
    situacao_anterior ENUM('Administrado','Nao_Administrado','Adiado') NOT NULL,
    situacao_nova ENUM('Administrado','Nao_Administrado','Adiado') NOT NULL,
    horario_real_anterior DATETIME NULL,
    horario_real_novo DATETIME NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (registro_medicamento_id) REFERENCES registros_medicamentos(id) ON DELETE RESTRICT,
    FOREIGN KEY (usuario_domiciliar_id) REFERENCES usuarios_domiciliares(id) ON DELETE RESTRICT,
    INDEX idx_correcao_medicamento (registro_medicamento_id, criado_em),
    FOREIGN KEY (cuidador_id) REFERENCES cuidadores_identificados(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Ligação opcional do alerta ao relato; não apaga histórico.
ALTER TABLE alertas
    ADD COLUMN ocorrencia_id BIGINT NULL,
    ADD CONSTRAINT fk_alerta_ocorrencia FOREIGN KEY (ocorrencia_id) REFERENCES ocorrencias(id) ON DELETE RESTRICT;

CREATE TABLE notificacoes (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    paciente_id INT NOT NULL,
    fisioterapeuta_id INT NULL,
    usuario_domiciliar_id INT NULL,
    alerta_id BIGINT NULL,
    titulo VARCHAR(150) NOT NULL,
    mensagem VARCHAR(500) NOT NULL,
    categoria ENUM('Lembrete','Alerta','Informacao') NOT NULL DEFAULT 'Informacao',
    lida_em DATETIME NULL,
    criada_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK ((fisioterapeuta_id IS NOT NULL) <> (usuario_domiciliar_id IS NOT NULL)),
    FOREIGN KEY (paciente_id) REFERENCES pacientes(id) ON DELETE RESTRICT,
    FOREIGN KEY (fisioterapeuta_id, paciente_id) REFERENCES pacientes(fisioterapeuta_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (usuario_domiciliar_id, paciente_id) REFERENCES vinculos_cuidado(usuario_id, paciente_id) ON DELETE RESTRICT,
    FOREIGN KEY (alerta_id) REFERENCES alertas(id) ON DELETE RESTRICT,
    INDEX idx_notificacao_profissional (fisioterapeuta_id, lida_em, criada_em),
    INDEX idx_notificacao_domiciliar (usuario_domiciliar_id, lida_em, criada_em)
) ENGINE=InnoDB;

CREATE TABLE tentativas_entrega (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    notificacao_id BIGINT NOT NULL,
    canal ENUM('PWA','WhatsApp','Email') NOT NULL,
    situacao ENUM('Pendente','Enviada','Falhou','Confirmada') NOT NULL DEFAULT 'Pendente',
    referencia_externa VARCHAR(200) NULL,
    detalhe_erro VARCHAR(500) NULL,
    tentada_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (notificacao_id) REFERENCES notificacoes(id) ON DELETE RESTRICT,
    INDEX idx_entrega_notificacao (notificacao_id, tentada_em)
) ENGINE=InnoDB;

CREATE TABLE auditoria_acessos (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tipo_ator ENUM('Fisioterapeuta','Domiciliar','Sistema') NOT NULL,
    ator_id INT NULL,
    paciente_id INT NULL,
    acao VARCHAR(80) NOT NULL,
    recurso VARCHAR(80) NOT NULL,
    recurso_id VARCHAR(64) NULL,
    ocorrido_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (paciente_id) REFERENCES pacientes(id) ON DELETE RESTRICT,
    INDEX idx_auditoria_paciente (paciente_id, ocorrido_em),
    INDEX idx_auditoria_ator (tipo_ator, ator_id, ocorrido_em)
) ENGINE=InnoDB;

CREATE TABLE relatos_domiciliares (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    paciente_id INT NOT NULL,
    usuario_domiciliar_id INT NULL,
    fisioterapeuta_id INT NULL,
    formato ENUM('Texto','Audio','Transcricao') NOT NULL DEFAULT 'Texto',
    texto TEXT NULL,
    caminho_audio VARCHAR(500) NULL,
    origem ENUM('Aplicativo','Telefone','Papel','WhatsApp','Profissional') NOT NULL DEFAULT 'Aplicativo',
    relato_em DATETIME NOT NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (texto IS NOT NULL OR caminho_audio IS NOT NULL),
    CHECK (usuario_domiciliar_id IS NOT NULL OR fisioterapeuta_id IS NOT NULL),
    FOREIGN KEY (paciente_id) REFERENCES pacientes(id) ON DELETE RESTRICT,
    FOREIGN KEY (usuario_domiciliar_id, paciente_id) REFERENCES vinculos_cuidado(usuario_id, paciente_id) ON DELETE RESTRICT,
    FOREIGN KEY (fisioterapeuta_id, paciente_id) REFERENCES pacientes(fisioterapeuta_id, id) ON DELETE RESTRICT,
    INDEX idx_relatos_paciente (paciente_id, relato_em)
) ENGINE=InnoDB;

CREATE TABLE autorizacoes_acesso (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    paciente_id INT NOT NULL,
    usuario_domiciliar_id INT NOT NULL,
    registrado_por_fisioterapeuta_id INT NOT NULL,
    concedente_nome VARCHAR(150) NOT NULL,
    fundamento VARCHAR(500) NOT NULL,
    concedida_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revogada_em DATETIME NULL,
    FOREIGN KEY (usuario_domiciliar_id, paciente_id) REFERENCES vinculos_cuidado(usuario_id, paciente_id) ON DELETE RESTRICT,
    FOREIGN KEY (registrado_por_fisioterapeuta_id, paciente_id) REFERENCES pacientes(fisioterapeuta_id, id) ON DELETE RESTRICT,
    INDEX idx_autorizacoes_paciente (paciente_id, concedida_em)
) ENGINE=InnoDB;

-- ==========================================
-- 6. TRIGGERS DE INTEGRIDADE E PERFORMANCE
-- ==========================================

DELIMITER //

CREATE TRIGGER trg_exercicio_versao_imutavel
BEFORE UPDATE ON exercicios
FOR EACH ROW
BEGIN
    IF NOT (NEW.nome <=> OLD.nome) OR NOT (NEW.descricao <=> OLD.descricao)
        OR NOT (NEW.categoria <=> OLD.categoria)
        OR NOT (NEW.fisioterapeuta_id <=> OLD.fisioterapeuta_id)
        OR NOT (NEW.exercicio_origem_id <=> OLD.exercicio_origem_id) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Crie uma nova versao do exercicio';
    END IF;
END //

CREATE TRIGGER trg_checkins_itens_snapshot_imutavel
BEFORE UPDATE ON checkins_itens
FOR EACH ROW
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

CREATE TRIGGER trg_checkins_after_insert
AFTER INSERT ON checkins
FOR EACH ROW
BEGIN
    UPDATE pacientes
    SET data_ultimo_checkin = GREATEST(COALESCE(data_ultimo_checkin, NEW.criado_em), NEW.criado_em)
    WHERE id = NEW.paciente_id;
END //

CREATE TRIGGER trg_alertas_before_update
BEFORE UPDATE ON alertas
FOR EACH ROW
BEGIN
    IF NEW.status IN ('Resolvido', 'Ignorado') AND OLD.status = 'Pendente' THEN
        SET NEW.resolvido_em = CURRENT_TIMESTAMP;
    END IF;
END //

DELIMITER ;

-- ==========================================
-- 7. VIEWS PARA O FRONT-END (REACT/VITE)
-- ==========================================

CREATE VIEW vw_dashboard_pacientes AS
SELECT p.id AS paciente_id, p.fisioterapeuta_id, p.nome, p.patologia_principal,
    p.data_ultimo_checkin,
    CASE WHEN totais.total_itens = 0 THEN NULL
         ELSE ROUND(100 * totais.concluidos / totais.total_itens, 1) END AS percentual_adesao,
    (SELECT c_sub.nivel_dor FROM checkins c_sub
     WHERE c_sub.paciente_id = p.id ORDER BY c_sub.data_registro DESC, c_sub.id DESC LIMIT 1) AS ultimo_nivel_dor
FROM pacientes p
LEFT JOIN (
    SELECT c.paciente_id, COUNT(ci.rotina_item_id) AS total_itens,
           SUM(CASE WHEN ci.concluido = TRUE THEN 1 ELSE 0 END) AS concluidos
    FROM checkins c JOIN checkins_itens ci ON ci.checkin_id = c.id
    GROUP BY c.paciente_id
) totais ON totais.paciente_id = p.id;

CREATE VIEW vw_resumo_medicamentos AS
SELECT mp.paciente_id, COUNT(rm.id) AS registros_informados,
    COALESCE(SUM(rm.situacao = 'Administrado'), 0) AS administrados,
    COALESCE(SUM(rm.situacao = 'Nao_Administrado'), 0) AS nao_administrados
FROM medicamentos_pacientes mp
LEFT JOIN registros_medicamentos rm ON rm.medicamento_paciente_id = mp.id
GROUP BY mp.paciente_id;

-- ==========================================
-- 8. DADOS FICTÍCIOS DE TESTE
-- ==========================================

START TRANSACTION;

-- 1. Fisioterapeutas
INSERT INTO fisioterapeutas (nome, crefito, email, senha_hash, ativo)
SELECT 'Ana Costa', 'TESTE-FISIO-101', 'ana.teste@cuidarplus.com',
       '$2b$12$O5vu7Q5G9Zui8JN5BpRMsOmNeh6dATuKrox4xTkvk82C6R6sC8Rcq', TRUE
WHERE NOT EXISTS (SELECT 1 FROM fisioterapeutas WHERE email = 'ana.teste@cuidarplus.com');
INSERT INTO fisioterapeutas (nome, crefito, email, senha_hash, ativo)
SELECT 'Bruno Almeida', 'TESTE-FISIO-102', 'bruno.teste@cuidarplus.com',
       '$2b$12$6uBIHm2cLdSaF1TX4Ba8NOkEoPFMrbjk3LKVTrVb4mHG/ZLm3QVCq', TRUE
WHERE NOT EXISTS (SELECT 1 FROM fisioterapeutas WHERE email = 'bruno.teste@cuidarplus.com');
SET @fisio_ana = (SELECT id FROM fisioterapeutas WHERE email = 'ana.teste@cuidarplus.com');
SET @fisio_bruno = (SELECT id FROM fisioterapeutas WHERE email = 'bruno.teste@cuidarplus.com');

-- 2. Pacientes
INSERT INTO pacientes (fisioterapeuta_id, nome, data_nascimento, email, telefone, patologia_principal, nome_familiar, telefone_familiar, status)
SELECT @fisio_ana, 'Maria Helena Silva', '1987-04-13', 'maria.teste@example.com', '77990000001', 'Reabilitacao de joelho', 'Paulo Silva', '77990000011', 'Ativo'
WHERE NOT EXISTS (SELECT 1 FROM pacientes WHERE email = 'maria.teste@example.com');
INSERT INTO pacientes (fisioterapeuta_id, nome, data_nascimento, email, telefone, patologia_principal, nome_familiar, telefone_familiar, status)
SELECT @fisio_ana, 'Carlos Eduardo Braga', '1979-08-20', 'carlos.teste@example.com', '77990000002', 'Lombalgia', 'Renata Braga', '77990000012', 'Ativo'
WHERE NOT EXISTS (SELECT 1 FROM pacientes WHERE email = 'carlos.teste@example.com');
INSERT INTO pacientes (fisioterapeuta_id, nome, data_nascimento, email, telefone, patologia_principal, nome_familiar, telefone_familiar, status)
SELECT @fisio_ana, 'Juliana Vasconcelos', '1992-11-05', 'juliana.teste@example.com', '77990000003', 'Cervicalgia', 'Lucas Vasconcelos', '77990000013', 'Ativo'
WHERE NOT EXISTS (SELECT 1 FROM pacientes WHERE email = 'juliana.teste@example.com');
INSERT INTO pacientes (fisioterapeuta_id, nome, data_nascimento, email, telefone, patologia_principal, nome_familiar, telefone_familiar, status)
SELECT @fisio_bruno, 'Roberto Albuquerque', '1966-03-10', 'roberto.teste@example.com', '77990000004', 'Mobilidade de tornozelo', 'Clara Albuquerque', '77990000014', 'Ativo'
WHERE NOT EXISTS (SELECT 1 FROM pacientes WHERE email = 'roberto.teste@example.com');
SET @maria = (SELECT id FROM pacientes WHERE email = 'maria.teste@example.com');
SET @carlos = (SELECT id FROM pacientes WHERE email = 'carlos.teste@example.com');
SET @juliana = (SELECT id FROM pacientes WHERE email = 'juliana.teste@example.com');
SET @roberto = (SELECT id FROM pacientes WHERE email = 'roberto.teste@example.com');

-- 3. Catálogo de exercícios
INSERT INTO exercicios (nome, descricao, categoria)
SELECT 'TESTE - Alongamento cervical', 'Movimentos leves e controlados, conforme orientacao profissional.', 'Alongamento'
WHERE NOT EXISTS (SELECT 1 FROM exercicios WHERE nome = 'TESTE - Alongamento cervical');
INSERT INTO exercicios (nome, descricao, categoria)
SELECT 'TESTE - Ponte de quadril', 'Elevacao controlada do quadril, conforme prescricao.', 'Fortalecimento'
WHERE NOT EXISTS (SELECT 1 FROM exercicios WHERE nome = 'TESTE - Ponte de quadril');
INSERT INTO exercicios (nome, descricao, categoria)
SELECT 'TESTE - Mobilidade de tornozelo', 'Movimentos controlados de flexao e extensao.', 'Mobilidade'
WHERE NOT EXISTS (SELECT 1 FROM exercicios WHERE nome = 'TESTE - Mobilidade de tornozelo');
INSERT INTO exercicios (nome, descricao, categoria)
SELECT 'TESTE - Respiracao diafragmatica', 'Exercicio respiratorio orientado por fisioterapeuta.', 'Respiratorio'
WHERE NOT EXISTS (SELECT 1 FROM exercicios WHERE nome = 'TESTE - Respiracao diafragmatica');
INSERT INTO exercicios (nome, descricao, categoria)
SELECT 'TESTE - Extensao de joelho', 'Extensao suave do joelho conforme plano individual.', 'Fortalecimento'
WHERE NOT EXISTS (SELECT 1 FROM exercicios WHERE nome = 'TESTE - Extensao de joelho');
SET @ex_joelho = (SELECT id FROM exercicios WHERE nome = 'TESTE - Extensao de joelho');
SET @ex_ponte = (SELECT id FROM exercicios WHERE nome = 'TESTE - Ponte de quadril');
SET @ex_cervical = (SELECT id FROM exercicios WHERE nome = 'TESTE - Alongamento cervical');
SET @ex_respiracao = (SELECT id FROM exercicios WHERE nome = 'TESTE - Respiracao diafragmatica');
SET @ex_tornozelo = (SELECT id FROM exercicios WHERE nome = 'TESTE - Mobilidade de tornozelo');

-- 4. Rotinas
INSERT INTO rotinas (paciente_id, fisioterapeuta_id, titulo, data_inicio, data_fim, status)
SELECT @maria, @fisio_ana, 'TESTE - Reabilitacao do joelho', DATE_SUB(CURDATE(), INTERVAL 10 DAY), DATE_ADD(CURDATE(), INTERVAL 20 DAY), 'Ativa'
WHERE NOT EXISTS (SELECT 1 FROM rotinas WHERE paciente_id = @maria AND titulo = 'TESTE - Reabilitacao do joelho');
INSERT INTO rotinas (paciente_id, fisioterapeuta_id, titulo, data_inicio, data_fim, status)
SELECT @carlos, @fisio_ana, 'TESTE - Mobilidade lombar', DATE_SUB(CURDATE(), INTERVAL 15 DAY), DATE_ADD(CURDATE(), INTERVAL 15 DAY), 'Ativa'
WHERE NOT EXISTS (SELECT 1 FROM rotinas WHERE paciente_id = @carlos AND titulo = 'TESTE - Mobilidade lombar');
INSERT INTO rotinas (paciente_id, fisioterapeuta_id, titulo, data_inicio, data_fim, status)
SELECT @juliana, @fisio_ana, 'TESTE - Alongamentos cervicais', DATE_SUB(CURDATE(), INTERVAL 5 DAY), DATE_ADD(CURDATE(), INTERVAL 25 DAY), 'Ativa'
WHERE NOT EXISTS (SELECT 1 FROM rotinas WHERE paciente_id = @juliana AND titulo = 'TESTE - Alongamentos cervicais');
INSERT INTO rotinas (paciente_id, fisioterapeuta_id, titulo, data_inicio, data_fim, status)
SELECT @roberto, @fisio_bruno, 'TESTE - Tornozelo', DATE_SUB(CURDATE(), INTERVAL 7 DAY), DATE_ADD(CURDATE(), INTERVAL 21 DAY), 'Ativa'
WHERE NOT EXISTS (SELECT 1 FROM rotinas WHERE paciente_id = @roberto AND titulo = 'TESTE - Tornozelo');
SET @rot_maria = (SELECT id FROM rotinas WHERE paciente_id = @maria AND titulo = 'TESTE - Reabilitacao do joelho' LIMIT 1);
SET @rot_carlos = (SELECT id FROM rotinas WHERE paciente_id = @carlos AND titulo = 'TESTE - Mobilidade lombar' LIMIT 1);
SET @rot_juliana = (SELECT id FROM rotinas WHERE paciente_id = @juliana AND titulo = 'TESTE - Alongamentos cervicais' LIMIT 1);
SET @rot_roberto = (SELECT id FROM rotinas WHERE paciente_id = @roberto AND titulo = 'TESTE - Tornozelo' LIMIT 1);

-- 5. Itens de rotina
INSERT IGNORE INTO rotinas_itens (rotina_id, exercicio_id, series, repeticoes, observacoes) VALUES
(@rot_maria, @ex_joelho, 3, 12, 'Sem forcar amplitudes'),
(@rot_maria, @ex_ponte, 3, 10, 'Movimento lento'),
(@rot_carlos, @ex_ponte, 2, 10, 'Conforme tolerancia'),
(@rot_carlos, @ex_respiracao, 2, 8, NULL),
(@rot_juliana, @ex_cervical, 2, 8, 'Interromper caso haja desconforto'),
(@rot_juliana, @ex_respiracao, 2, 10, NULL),
(@rot_roberto, @ex_tornozelo, 3, 12, NULL);

-- 6. Check-ins
INSERT INTO checkins (paciente_id, rotina_id, data_registro, nivel_dor, observacoes_paciente)
SELECT @maria, @rot_maria, CURDATE(), 2, 'Realizei os exercicios sem dificuldades.'
WHERE NOT EXISTS (SELECT 1 FROM checkins WHERE paciente_id = @maria AND data_registro = CURDATE());
INSERT INTO checkins (paciente_id, rotina_id, data_registro, nivel_dor, observacoes_paciente)
SELECT @maria, @rot_maria, DATE_SUB(CURDATE(), INTERVAL 1 DAY), 3, 'Melhora gradual.'
WHERE NOT EXISTS (SELECT 1 FROM checkins WHERE paciente_id = @maria AND data_registro = DATE_SUB(CURDATE(), INTERVAL 1 DAY));
INSERT INTO checkins (paciente_id, rotina_id, data_registro, nivel_dor, observacoes_paciente)
SELECT @carlos, @rot_carlos, DATE_SUB(CURDATE(), INTERVAL 4 DAY), 6, 'Desconforto ao realizar movimentos.'
WHERE NOT EXISTS (SELECT 1 FROM checkins WHERE paciente_id = @carlos AND data_registro = DATE_SUB(CURDATE(), INTERVAL 4 DAY));
INSERT INTO checkins (paciente_id, rotina_id, data_registro, nivel_dor, observacoes_paciente)
SELECT @juliana, @rot_juliana, CURDATE(), 9, 'Dor intensa hoje. Solicito avaliacao.'
WHERE NOT EXISTS (SELECT 1 FROM checkins WHERE paciente_id = @juliana AND data_registro = CURDATE());
INSERT INTO checkins (paciente_id, rotina_id, data_registro, nivel_dor, observacoes_paciente)
SELECT @roberto, @rot_roberto, CURDATE(), 1, 'Exercicios concluidos.'
WHERE NOT EXISTS (SELECT 1 FROM checkins WHERE paciente_id = @roberto AND data_registro = CURDATE());

SET @chk_maria_hoje = (SELECT id FROM checkins WHERE paciente_id = @maria AND data_registro = CURDATE());
SET @chk_maria_ontem = (SELECT id FROM checkins WHERE paciente_id = @maria AND data_registro = DATE_SUB(CURDATE(), INTERVAL 1 DAY));
SET @chk_carlos = (SELECT id FROM checkins WHERE paciente_id = @carlos AND data_registro = DATE_SUB(CURDATE(), INTERVAL 4 DAY));
SET @chk_juliana = (SELECT id FROM checkins WHERE paciente_id = @juliana AND data_registro = CURDATE());
SET @chk_roberto = (SELECT id FROM checkins WHERE paciente_id = @roberto AND data_registro = CURDATE());

UPDATE rotinas SET rotina_origem_id=id WHERE rotina_origem_id IS NULL;

-- 7. Itens concluídos nos check-ins
INSERT IGNORE INTO checkins_itens (checkin_id, rotina_item_id, rotina_id, concluido, snapshot_nome, snapshot_series, snapshot_repeticoes, snapshot_duracao_minutos)
SELECT @chk_maria_hoje, ri.id, @rot_maria, TRUE, e.nome, ri.series, ri.repeticoes, ri.duracao_minutos FROM rotinas_itens ri JOIN exercicios e ON e.id=ri.exercicio_id WHERE ri.rotina_id = @rot_maria;
INSERT IGNORE INTO checkins_itens (checkin_id, rotina_item_id, rotina_id, concluido, snapshot_nome, snapshot_series, snapshot_repeticoes, snapshot_duracao_minutos)
SELECT @chk_maria_ontem, ri.id, @rot_maria, (exercicio_id = @ex_joelho), e.nome, ri.series, ri.repeticoes, ri.duracao_minutos FROM rotinas_itens ri JOIN exercicios e ON e.id=ri.exercicio_id WHERE ri.rotina_id = @rot_maria;
INSERT IGNORE INTO checkins_itens (checkin_id, rotina_item_id, rotina_id, concluido, snapshot_nome, snapshot_series, snapshot_repeticoes, snapshot_duracao_minutos)
SELECT @chk_carlos, ri.id, @rot_carlos, (exercicio_id = @ex_respiracao), e.nome, ri.series, ri.repeticoes, ri.duracao_minutos FROM rotinas_itens ri JOIN exercicios e ON e.id=ri.exercicio_id WHERE ri.rotina_id = @rot_carlos;
INSERT IGNORE INTO checkins_itens (checkin_id, rotina_item_id, rotina_id, concluido, snapshot_nome, snapshot_series, snapshot_repeticoes, snapshot_duracao_minutos)
SELECT @chk_juliana, ri.id, @rot_juliana, FALSE, e.nome, ri.series, ri.repeticoes, ri.duracao_minutos FROM rotinas_itens ri JOIN exercicios e ON e.id=ri.exercicio_id WHERE ri.rotina_id = @rot_juliana;
INSERT IGNORE INTO checkins_itens (checkin_id, rotina_item_id, rotina_id, concluido, snapshot_nome, snapshot_series, snapshot_repeticoes, snapshot_duracao_minutos)
SELECT @chk_roberto, ri.id, @rot_roberto, TRUE, e.nome, ri.series, ri.repeticoes, ri.duracao_minutos FROM rotinas_itens ri JOIN exercicios e ON e.id=ri.exercicio_id WHERE ri.rotina_id = @rot_roberto;

-- 8. Alertas (já vinculando checkin_id da Juliana)
INSERT INTO alertas (paciente_id, fisioterapeuta_id, checkin_id, nivel_urgencia, descricao, status)
SELECT @juliana, @fisio_ana, @chk_juliana, 'Urgente', '[TESTE] Dor elevada no check-in (9/10). Avaliar paciente.', 'Pendente'
WHERE NOT EXISTS (SELECT 1 FROM alertas WHERE paciente_id = @juliana AND descricao = '[TESTE] Dor elevada no check-in (9/10). Avaliar paciente.');
INSERT INTO alertas (paciente_id, fisioterapeuta_id, nivel_urgencia, descricao, status)
SELECT @carlos, @fisio_ana, 'Atencao', '[TESTE] Ausencia de check-ins recentes. Verificar adesao.', 'Pendente'
WHERE NOT EXISTS (SELECT 1 FROM alertas WHERE paciente_id = @carlos AND descricao = '[TESTE] Ausencia de check-ins recentes. Verificar adesao.');
INSERT INTO alertas (paciente_id, fisioterapeuta_id, nivel_urgencia, descricao, status)
SELECT @roberto, @fisio_bruno, 'Info', '[TESTE] Acompanhamento de mobilidade agendado.', 'Pendente'
WHERE NOT EXISTS (SELECT 1 FROM alertas WHERE paciente_id = @roberto AND descricao = '[TESTE] Acompanhamento de mobilidade agendado.');

-- 9. Agendamentos
INSERT INTO agendamentos (fisioterapeuta_id, paciente_id, data_hora_inicio, data_hora_fim, modalidade, status)
SELECT @fisio_ana, @maria, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '09:45:00'), 'Presencial', 'Agendado'
WHERE NOT EXISTS (SELECT 1 FROM agendamentos WHERE paciente_id = @maria AND data_hora_inicio = TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '09:00:00'));
INSERT INTO agendamentos (fisioterapeuta_id, paciente_id, data_hora_inicio, data_hora_fim, modalidade, status)
SELECT @fisio_ana, @juliana, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '10:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '10:30:00'), 'Online', 'Agendado'
WHERE NOT EXISTS (SELECT 1 FROM agendamentos WHERE paciente_id = @juliana AND data_hora_inicio = TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '10:00:00'));
INSERT INTO agendamentos (fisioterapeuta_id, paciente_id, data_hora_inicio, data_hora_fim, modalidade, status)
SELECT @fisio_bruno, @roberto, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '11:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '11:45:00'), 'Presencial', 'Agendado'
WHERE NOT EXISTS (SELECT 1 FROM agendamentos WHERE paciente_id = @roberto AND data_hora_inicio = TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '11:00:00'));

-- 10. Metas, Medicamentos, Ocorrências e Notificações
INSERT INTO metas_funcionais (paciente_id, fisioterapeuta_id, descricao, prazo, data_inicio, data_prevista)
VALUES (@maria, @fisio_ana, '[TESTE] Realizar movimentos funcionais com menor desconforto', 'Curto', CURDATE(), DATE_ADD(CURDATE(), INTERVAL 30 DAY)),
       (@carlos, @fisio_ana, '[TESTE] Aumentar independencia nas atividades diarias', 'Medio', CURDATE(), DATE_ADD(CURDATE(), INTERVAL 90 DAY));
SET @meta_maria = (SELECT id FROM metas_funcionais WHERE paciente_id = @maria LIMIT 1);
INSERT INTO evolucoes_metas (meta_id, fisioterapeuta_id, data_avaliacao, descricao, nivel_progresso)
VALUES (@meta_maria, @fisio_ana, CURDATE(), '[TESTE] Meta definida; reavaliacao pendente', 10);

INSERT INTO medicamentos (nome, apresentacao) VALUES
('[TESTE] Medicamento A', 'Exemplo didatico'),
('[TESTE] Medicamento B', 'Exemplo didatico');
SET @med_a = (SELECT id FROM medicamentos WHERE nome = '[TESTE] Medicamento A');
INSERT INTO medicamentos_pacientes
    (paciente_id, medicamento_id, registrado_por_fisioterapeuta_id, prescritor_nome, orientacao_prescrita, dose_informada, via_administracao, frequencia_texto, data_inicio, data_fim)
VALUES (@maria, @med_a, @fisio_ana, 'Profissional prescritor ficticio', '[TESTE] Orientacao ficticia; nao utilizar para administracao real', '[TESTE] Sem dose real', '[TESTE] Nao aplicavel', '[TESTE] Horarios ilustrativos', CURDATE(), DATE_ADD(CURDATE(), INTERVAL 20 DAY));
SET @mp_a = (SELECT id FROM medicamentos_pacientes WHERE paciente_id = @maria AND medicamento_id = @med_a);
INSERT INTO horarios_medicamentos (medicamento_paciente_id, horario)
VALUES (@mp_a, '09:00:00'), (@mp_a, '20:00:00');
INSERT INTO rotinas_medicamentos (rotina_id, medicamento_paciente_id, paciente_id)
SELECT id, @mp_a, @maria FROM rotinas WHERE paciente_id = @maria ORDER BY id LIMIT 1;
SET @horario_manha = (SELECT id FROM horarios_medicamentos WHERE medicamento_paciente_id = @mp_a AND horario = '09:00:00');

INSERT INTO registros_medicamentos
    (horario_id, medicamento_paciente_id, paciente_id, data_programada, horario_programado, situacao, data_hora_real, origem_registro, observacoes, fisioterapeuta_id)
VALUES (@horario_manha, @mp_a, @maria, CURDATE(), '09:00:00', 'Administrado', NOW(), 'Profissional', '[TESTE] Registro informado por telefone', @fisio_ana);

INSERT INTO ocorrencias (paciente_id, fisioterapeuta_id, tipo, intensidade_dor, descricao, ocorrido_em, origem_registro)
VALUES (@juliana, @fisio_ana, 'Dor', 9, '[TESTE] Relato de desconforto para analise profissional', NOW(), 'Profissional');
SET @ocorrencia_juliana = (SELECT id FROM ocorrencias WHERE paciente_id = @juliana ORDER BY id DESC LIMIT 1);
UPDATE alertas SET ocorrencia_id = @ocorrencia_juliana
WHERE paciente_id = @juliana AND descricao = '[TESTE] Dor elevada no check-in (9/10). Avaliar paciente.';

-- Vincula também os demais alertas fictícios a ocorrências internas.
-- Assim, todos os alertas pendentes de teste podem ser encerrados pelo fluxo de ocorrências.
SET @alerta_carlos = (SELECT id FROM alertas WHERE paciente_id = @carlos
    AND descricao = '[TESTE] Ausencia de check-ins recentes. Verificar adesao.');
INSERT INTO ocorrencias (paciente_id, fisioterapeuta_id, tipo, descricao, ocorrido_em, origem_registro, gerada_por_alerta)
SELECT paciente_id, fisioterapeuta_id, 'Outro', descricao, criado_em, 'Profissional', TRUE
FROM alertas WHERE id = @alerta_carlos AND ocorrencia_id IS NULL AND status = 'Pendente';
SET @ocorrencia_carlos = LAST_INSERT_ID();
UPDATE alertas SET ocorrencia_id = @ocorrencia_carlos
WHERE id = @alerta_carlos AND ocorrencia_id IS NULL AND status = 'Pendente';

SET @alerta_roberto = (SELECT id FROM alertas WHERE paciente_id = @roberto
    AND descricao = '[TESTE] Acompanhamento de mobilidade agendado.');
INSERT INTO ocorrencias (paciente_id, fisioterapeuta_id, tipo, descricao, ocorrido_em, origem_registro, gerada_por_alerta)
SELECT paciente_id, fisioterapeuta_id, 'Outro', descricao, criado_em, 'Profissional', TRUE
FROM alertas WHERE id = @alerta_roberto AND ocorrencia_id IS NULL AND status = 'Pendente';
SET @ocorrencia_roberto = LAST_INSERT_ID();
UPDATE alertas SET ocorrencia_id = @ocorrencia_roberto
WHERE id = @alerta_roberto AND ocorrencia_id IS NULL AND status = 'Pendente';

INSERT INTO notificacoes (paciente_id, fisioterapeuta_id, alerta_id, titulo, mensagem, categoria)
SELECT @juliana, @fisio_ana, id, '[TESTE] Novo relato', 'Existe uma ocorrencia para avaliacao profissional', 'Alerta'
FROM alertas WHERE paciente_id = @juliana ORDER BY id DESC LIMIT 1;

COMMIT;

-- ==========================================
-- 9. CONFERÊNCIA APÓS IMPORTAÇÃO
-- ==========================================

SELECT 'fisioterapeutas' AS tabela, COUNT(*) AS total FROM fisioterapeutas
UNION ALL SELECT 'convites_profissionais', COUNT(*) FROM convites_profissionais
UNION ALL SELECT 'pacientes', COUNT(*) FROM pacientes
UNION ALL SELECT 'exercicios', COUNT(*) FROM exercicios
UNION ALL SELECT 'rotinas', COUNT(*) FROM rotinas
UNION ALL SELECT 'rotinas_itens', COUNT(*) FROM rotinas_itens
UNION ALL SELECT 'checkins', COUNT(*) FROM checkins
UNION ALL SELECT 'checkins_itens', COUNT(*) FROM checkins_itens
UNION ALL SELECT 'alertas', COUNT(*) FROM alertas
UNION ALL SELECT 'agendamentos', COUNT(*) FROM agendamentos
UNION ALL SELECT 'medicamentos', COUNT(*) FROM medicamentos
UNION ALL SELECT 'medicamentos_pacientes', COUNT(*) FROM medicamentos_pacientes
UNION ALL SELECT 'horarios_medicamentos', COUNT(*) FROM horarios_medicamentos
UNION ALL SELECT 'rotinas_medicamentos', COUNT(*) FROM rotinas_medicamentos
UNION ALL SELECT 'registros_medicamentos', COUNT(*) FROM registros_medicamentos
UNION ALL SELECT 'metas_funcionais', COUNT(*) FROM metas_funcionais
UNION ALL SELECT 'ocorrencias', COUNT(*) FROM ocorrencias
UNION ALL SELECT 'notificacoes', COUNT(*) FROM notificacoes;

SELECT * FROM vw_dashboard_pacientes WHERE fisioterapeuta_id = @fisio_ana;

-- Deve retornar zero em uma instalação nova com os dados fictícios acima.
SELECT COUNT(*) AS alertas_pendentes_sem_ocorrencia
FROM alertas
WHERE status = 'Pendente' AND ocorrencia_id IS NULL;
