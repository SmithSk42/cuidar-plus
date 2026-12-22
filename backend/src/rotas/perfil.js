'use strict';

const express = require('express');
const banco = require('../banco/conexao');
const { exigirAutenticacao } = require('../intermediarios/autenticacao');
const { exigirAcessoDomiciliar } = require('../intermediarios/acesso-domiciliar');
const { dataValida, emailValido, idPositivo, texto } = require('../utilitarios/validacao');
const { normalizarCrefito } = require('../utilitarios/crefito');

const rotasPerfil = express.Router();
const camposFisioterapeuta = {
  nome: { coluna: 'nome', tipo: 'texto', limite: 100 },
  email: { coluna: 'email', tipo: 'email' },
  crefito: { coluna: 'crefito', tipo: 'crefito' }
};
const camposPaciente = {
  nome: { coluna: 'nome', tipo: 'texto', limite: 100 },
  data_nascimento: { coluna: 'data_nascimento', tipo: 'data' },
  nome_preferido: { coluna: 'nome_preferido', tipo: 'opcional', limite: 100 },
  medico_acompanhante: { coluna: 'medico_acompanhante', tipo: 'opcional', limite: 150 },
  objetivo_geral: { coluna: 'objetivo_geral', tipo: 'opcional', limite: 500 },
  email: { coluna: 'email', tipo: 'opcional_email' },
  telefone: { coluna: 'telefone', tipo: 'opcional', limite: 20 },
  patologia_principal: { coluna: 'patologia_principal', tipo: 'texto', limite: 100 },
  nome_familiar: { coluna: 'nome_familiar', tipo: 'opcional', limite: 100 },
  telefone_familiar: { coluna: 'telefone_familiar', tipo: 'opcional', limite: 20 },
  status: { coluna: 'status', tipo: 'status' },
  observacoes_cadastro: { coluna: 'observacoes_cadastro', tipo: 'opcional', limite: 500 }
};
const camposFamiliar = {
  nome: { coluna: 'nome', tipo: 'texto', limite: 100 },
  email: { coluna: 'email', tipo: 'email' }
};
const camposContaPaciente = camposFamiliar;

function validarCampos(body, definicoes) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const nomes = Object.keys(body);
  if (!nomes.length || nomes.some(nome => !Object.hasOwn(definicoes, nome))) return null;

  const valores = {};
  for (const nome of nomes) {
    const { tipo, limite } = definicoes[nome];
    const valor = body[nome];
    if (tipo === 'texto') {
      valores[nome] = texto(valor, limite);
    } else if (tipo === 'opcional') {
      if (valor === null || (typeof valor === 'string' && !valor.trim())) valores[nome] = null;
      else valores[nome] = texto(valor, limite);
    } else if (tipo === 'email') {
      valores[nome] = emailValido(valor);
    } else if (tipo === 'opcional_email') {
      valores[nome] = valor === null || (typeof valor === 'string' && !valor.trim()) ? null : emailValido(valor);
    } else if (tipo === 'crefito') {
      valores[nome] = normalizarCrefito(valor);
    } else if (tipo === 'data') {
      valores[nome] = dataValida(valor) && valor <= new Date().toISOString().slice(0, 10)
        ? valor
        : null;
    } else if (tipo === 'status') {
      valores[nome] = ['Ativo', 'Inativo', 'Alta'].includes(valor) ? valor : null;
    }
    const campoOpcional = tipo === 'opcional' || tipo === 'opcional_email';
    const vazio = valor === null || (typeof valor === 'string' && !valor.trim());
    if (valores[nome] === null && (!campoOpcional || !vazio)) return null;
  }
  return valores;
}

function montarAtualizacao(valores, definicoes) {
  const colunas = Object.keys(valores);
  return {
    sql: colunas.map(nome => `${definicoes[nome].coluna}=?`).join(', '),
    parametros: colunas.map(nome => valores[nome])
  };
}

async function registrarAuditoria(conexao, atorId, pacienteId, acao, recurso, recursoId) {
  await conexao.execute(
    `INSERT INTO auditoria_acessos
      (tipo_ator,ator_id,paciente_id,acao,recurso,recurso_id)
     VALUES('Fisioterapeuta',?,?,?,?,?)`,
    [atorId, pacienteId, acao, recurso, String(recursoId)]
  );
}

rotasPerfil.get('/fisioterapeuta', exigirAutenticacao, async (req, res, next) => {
  try {
    const [[fisioterapeuta]] = await banco.execute(
      'SELECT id,nome,email,crefito FROM fisioterapeutas WHERE id=? AND ativo=TRUE LIMIT 1',
      [req.usuario.id]
    );
    if (!fisioterapeuta) return res.status(404).json({ erro: 'Perfil não encontrado.' });

    const [pacientes] = await banco.execute(
      `SELECT id,nome,DATE_FORMAT(data_nascimento,'%Y-%m-%d') AS data_nascimento,
        nome_preferido,medico_acompanhante,objetivo_geral,
        email,telefone,patologia_principal,nome_familiar,telefone_familiar,status,observacoes_cadastro
       FROM pacientes WHERE fisioterapeuta_id=? ORDER BY nome,id`,
      [req.usuario.id]
    );
    const [contasPaciente] = await banco.execute(
      `SELECT u.id AS usuario_id,u.nome,u.email,v.paciente_id
       FROM vinculos_cuidado v
       JOIN usuarios_domiciliares u ON u.id=v.usuario_id
       JOIN pacientes p ON p.id=v.paciente_id AND p.fisioterapeuta_id=?
       WHERE v.papel='Paciente' AND v.status='Ativo'
         AND u.ativo=TRUE AND u.modo='Conta' AND u.equipe_paciente_id IS NULL
       ORDER BY p.id`,
      [req.usuario.id]
    );
    const contasPorPaciente = new Map();
    for (const paciente of pacientes) {
      contasPorPaciente.set(Number(paciente.id), []);
    }
    for (const conta of contasPaciente) {
      contasPorPaciente.get(Number(conta.paciente_id))?.push({
        id: conta.usuario_id,
        nome: conta.nome,
        email: conta.email
      });
    }
    for (const paciente of pacientes) {
      paciente.contasDomiciliares = contasPorPaciente.get(Number(paciente.id));
    }
    const [vinculos] = await banco.execute(
      `SELECT u.id,u.nome,u.email,p.id AS paciente_id,p.nome AS paciente
       FROM vinculos_cuidado v
       JOIN usuarios_domiciliares u ON u.id=v.usuario_id
       JOIN pacientes p ON p.id=v.paciente_id AND p.fisioterapeuta_id=?
       WHERE v.papel='Familiar' AND v.status='Ativo'
         AND u.ativo=TRUE AND u.modo='Conta' AND u.equipe_paciente_id IS NULL
       ORDER BY u.nome,p.nome`,
      [req.usuario.id]
    );
    const familiaresPorId = new Map();
    for (const vinculo of vinculos) {
      if (!familiaresPorId.has(vinculo.id)) {
        familiaresPorId.set(vinculo.id, {
          id: vinculo.id,
          nome: vinculo.nome,
          email: vinculo.email,
          pacientes: []
        });
      }
      familiaresPorId.get(vinculo.id).pacientes.push({
        id: vinculo.paciente_id,
        nome: vinculo.paciente
      });
    }
    res.json({
      fisioterapeuta,
      pacientes,
      familiares: [...familiaresPorId.values()]
    });
  } catch (erro) {
    next(erro);
  }
});

rotasPerfil.patch('/fisioterapeuta', exigirAutenticacao, async (req, res, next) => {
  const valores = validarCampos(req.body, camposFisioterapeuta);
  if (!valores) return res.status(400).json({ erro: 'Informe nome, e-mail ou CREFITO válidos.' });
  const atualizacao = montarAtualizacao(valores, camposFisioterapeuta);
  let conexao;
  try {
    conexao = await banco.getConnection();
    await conexao.beginTransaction();
    const [resultado] = await conexao.execute(
      `UPDATE fisioterapeutas SET ${atualizacao.sql} WHERE id=? AND ativo=TRUE`,
      [...atualizacao.parametros, req.usuario.id]
    );
    if (!resultado.affectedRows) {
      const [[existente]] = await conexao.execute(
        'SELECT id FROM fisioterapeutas WHERE id=? AND ativo=TRUE LIMIT 1',
        [req.usuario.id]
      );
      if (!existente) {
        await conexao.rollback();
        return res.status(404).json({ erro: 'Perfil não encontrado.' });
      }
    }
    await conexao.execute(
      `INSERT INTO auditoria_acessos
        (tipo_ator,ator_id,acao,recurso,recurso_id)
       VALUES('Fisioterapeuta',?,'Atualizou o próprio perfil','fisioterapeutas',?)`,
      [req.usuario.id, String(req.usuario.id)]
    );
    await conexao.commit();
    res.json({ mensagem: 'Perfil atualizado.' });
  } catch (erro) {
    if (conexao) await conexao.rollback();
    if (erro.code === 'ER_DUP_ENTRY') return res.status(409).json({ erro: 'E-mail ou CREFITO já cadastrado.' });
    next(erro);
  } finally {
    conexao?.release();
  }
});

rotasPerfil.patch('/pacientes/:id', exigirAutenticacao, async (req, res, next) => {
  const pacienteId = idPositivo(req.params.id);
  const valores = validarCampos(req.body, camposPaciente);
  if (!pacienteId || !valores) return res.status(400).json({ erro: 'Informe dados válidos para o paciente.' });
  const atualizacao = montarAtualizacao(valores, camposPaciente);
  let conexao;
  try {
    conexao = await banco.getConnection();
    await conexao.beginTransaction();
    const [[paciente]] = await conexao.execute(
      'SELECT id FROM pacientes WHERE id=? AND fisioterapeuta_id=? FOR UPDATE',
      [pacienteId, req.usuario.id]
    );
    if (!paciente) {
      await conexao.rollback();
      return res.status(404).json({ erro: 'Paciente não encontrado.' });
    }
    await conexao.execute(
      `UPDATE pacientes SET ${atualizacao.sql} WHERE id=? AND fisioterapeuta_id=?`,
      [...atualizacao.parametros, pacienteId, req.usuario.id]
    );
    await registrarAuditoria(conexao, req.usuario.id, pacienteId, 'Atualizou perfil', 'pacientes', pacienteId);
    await conexao.commit();
    res.json({ mensagem: 'Cadastro do paciente atualizado.' });
  } catch (erro) {
    if (conexao) await conexao.rollback();
    if (erro.code === 'ER_DUP_ENTRY') return res.status(409).json({ erro: 'E-mail já cadastrado para outro paciente.' });
    next(erro);
  } finally {
    conexao?.release();
  }
});

rotasPerfil.patch('/pacientes/:id/contas/:contaId', exigirAutenticacao, async (req, res, next) => {
  const pacienteId = idPositivo(req.params.id);
  const contaId = idPositivo(req.params.contaId);
  const valores = validarCampos(req.body, camposContaPaciente);
  if (!pacienteId || !contaId || !valores) return res.status(400).json({ erro: 'Informe nome e e-mail válidos para a conta do paciente.' });
  const atualizacao = montarAtualizacao(valores, camposContaPaciente);
  let conexao;
  try {
    conexao = await banco.getConnection();
    await conexao.beginTransaction();
    const [[conta]] = await conexao.execute(
      `SELECT u.id AS usuario_id,p.id AS paciente_id
       FROM usuarios_domiciliares u
       JOIN vinculos_cuidado v ON v.usuario_id=u.id AND v.papel='Paciente' AND v.status='Ativo'
       JOIN pacientes p ON p.id=v.paciente_id AND p.fisioterapeuta_id=?
       WHERE p.id=? AND u.id=? AND u.ativo=TRUE AND u.modo='Conta' AND u.equipe_paciente_id IS NULL
       FOR UPDATE`,
      [req.usuario.id, pacienteId, contaId]
    );
    if (!conta) {
      await conexao.rollback();
      return res.status(404).json({ erro: 'Conta individual ativa não encontrada para este paciente.' });
    }
    await conexao.execute(
      `UPDATE usuarios_domiciliares SET ${atualizacao.sql},versao_sessao=versao_sessao+1
       WHERE id=? AND ativo=TRUE AND modo='Conta' AND equipe_paciente_id IS NULL`,
      [...atualizacao.parametros, conta.usuario_id]
    );
    await registrarAuditoria(
      conexao,
      req.usuario.id,
      pacienteId,
      'Atualizou conta de paciente',
      'usuarios_domiciliares',
      conta.usuario_id
    );
    await conexao.commit();
    res.json({ mensagem: 'Conta do paciente atualizada. Ele precisará entrar novamente.' });
  } catch (erro) {
    if (conexao) await conexao.rollback();
    if (erro.code === 'ER_DUP_ENTRY') return res.status(409).json({ erro: 'E-mail já utilizado por outra conta.' });
    next(erro);
  } finally {
    conexao?.release();
  }
});

rotasPerfil.patch('/familiares/:id', exigirAutenticacao, async (req, res, next) => {
  const familiarId = idPositivo(req.params.id);
  const valores = validarCampos(req.body, camposFamiliar);
  if (!familiarId || !valores) return res.status(400).json({ erro: 'Informe nome e e-mail válidos para o familiar.' });
  const atualizacao = montarAtualizacao(valores, camposFamiliar);
  let conexao;
  try {
    conexao = await banco.getConnection();
    await conexao.beginTransaction();
    const [[vinculo]] = await conexao.execute(
      `SELECT p.id AS paciente_id
       FROM usuarios_domiciliares u
       JOIN vinculos_cuidado v ON v.usuario_id=u.id AND v.papel='Familiar' AND v.status='Ativo'
       JOIN pacientes p ON p.id=v.paciente_id AND p.fisioterapeuta_id=?
       WHERE u.id=? AND u.ativo=TRUE AND u.modo='Conta' AND u.equipe_paciente_id IS NULL
       ORDER BY p.id LIMIT 1 FOR UPDATE`,
      [req.usuario.id, familiarId]
    );
    if (!vinculo) {
      await conexao.rollback();
      return res.status(404).json({ erro: 'Familiar não encontrado nos pacientes vinculados.' });
    }
    await conexao.execute(
      `UPDATE usuarios_domiciliares SET ${atualizacao.sql},versao_sessao=versao_sessao+1
       WHERE id=? AND ativo=TRUE AND modo='Conta' AND equipe_paciente_id IS NULL`,
      [...atualizacao.parametros, familiarId]
    );
    await registrarAuditoria(
      conexao,
      req.usuario.id,
      vinculo.paciente_id,
      'Atualizou perfil de familiar',
      'usuarios_domiciliares',
      familiarId
    );
    await conexao.commit();
    res.json({ mensagem: 'Cadastro do familiar atualizado. Ele precisará entrar novamente.' });
  } catch (erro) {
    if (conexao) await conexao.rollback();
    if (erro.code === 'ER_DUP_ENTRY') return res.status(409).json({ erro: 'E-mail já utilizado por outra conta.' });
    next(erro);
  } finally {
    conexao?.release();
  }
});

rotasPerfil.get('/domiciliar', exigirAcessoDomiciliar, async (req, res, next) => {
  const usuarioId = req.usuarioDomiciliar.id;
  try {
    const [[usuario]] = await banco.execute(
      `SELECT id,nome,IF(modo='Dispositivo',NULL,email) AS email,modo
       FROM usuarios_domiciliares WHERE id=? AND ativo=TRUE LIMIT 1`,
      [usuarioId]
    );
    if (!usuario) return res.status(404).json({ erro: 'Perfil não encontrado.' });

    const [vinculos] = await banco.execute(
      `SELECT p.id AS paciente_id,p.nome AS paciente,v.papel
       FROM vinculos_cuidado v
       JOIN pacientes p ON p.id=v.paciente_id AND p.status='Ativo'
       WHERE v.usuario_id=? AND v.status='Ativo'
       ORDER BY p.nome,p.id`,
      [usuarioId]
    );
    const [cadastrosPaciente] = await banco.execute(
      `SELECT p.id,p.nome,DATE_FORMAT(p.data_nascimento,'%Y-%m-%d') AS data_nascimento,
        p.nome_preferido,p.medico_acompanhante,
        p.objetivo_geral,p.email,p.telefone,p.patologia_principal,p.nome_familiar,
        p.telefone_familiar,p.observacoes_cadastro
       FROM pacientes p
       JOIN vinculos_cuidado v ON v.paciente_id=p.id AND v.usuario_id=?
         AND v.papel='Paciente' AND v.status='Ativo'
       WHERE p.status='Ativo' ORDER BY p.nome,p.id`,
      [usuarioId]
    );
    res.json({
      usuario: { ...usuario, perfil: 'domiciliar' },
      vinculos,
      cadastrosPaciente
    });
  } catch (erro) {
    next(erro);
  }
});

rotasPerfil.patch('/domiciliar', exigirAcessoDomiciliar, (_req, res) => {
  res.status(403).json({ erro: 'Este perfil é somente para consulta. Solicite alterações ao fisioterapeuta responsável.' });
});

module.exports = { rotasPerfil };
