'use strict';

const express = require('express');
const banco = require('../banco/conexao');
const { exigirAutenticacao } = require('../intermediarios/autenticacao');
const { exigirAcessoDomiciliar } = require('../intermediarios/acesso-domiciliar');
const { emailValido, idPositivo, texto } = require('../utilitarios/validacao');
const { normalizarCrefito } = require('../utilitarios/crefito');

const { nascimentoValido, normalizarContato } = require('../utilitarios/cadastro-paciente');
const { colunasCadastro, revisaoCadastro, registrarAlteracoes, aplicarSituacao } = require('../services/cadastro-paciente');
const { criarTrocaEmail } = require('../services/email-profissional');
const { criarLimite } = require('../intermediarios/limite-publico');
const rotasPerfil = express.Router();
rotasPerfil.patch('/fisioterapeuta/email', exigirAutenticacao, criarLimite({ maximo: 10 }), criarTrocaEmail(banco));
const camposFisioterapeuta = {
  nome: { coluna: 'nome', tipo: 'texto', limite: 100 },
  crefito: { coluna: 'crefito', tipo: 'crefito' }
};
const camposPaciente = {
  nome: { coluna: 'nome', tipo: 'texto', limite: 100 },
  data_nascimento: { coluna: 'data_nascimento', tipo: 'data' },
  nome_preferido: { coluna: 'nome_preferido', tipo: 'opcional', limite: 100 },
  medico_acompanhante: { coluna: 'medico_acompanhante', tipo: 'opcional', limite: 150 },
  objetivo_geral: { coluna: 'objetivo_geral', tipo: 'opcional', limite: 500 },
  email: { coluna: 'email', tipo: 'opcional_email' },
  telefone: { coluna: 'telefone', tipo: 'telefone' },
  patologia_principal: { coluna: 'patologia_principal', tipo: 'texto', limite: 100 },
  nome_familiar: { coluna: 'nome_familiar', tipo: 'opcional', limite: 100 },
  telefone_familiar: { coluna: 'telefone_familiar', tipo: 'telefone' },
  observacoes_cadastro: { coluna: 'observacoes_cadastro', tipo: 'opcional', limite: 500 }
};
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
    } else if (tipo === 'telefone') {
      valores[nome] = normalizarContato(valor);
    } else if (tipo === 'opcional_email') {
      valores[nome] = valor === null || (typeof valor === 'string' && !valor.trim()) ? null : emailValido(valor);
    } else if (tipo === 'crefito') {
      valores[nome] = normalizarCrefito(valor);
    } else if (tipo === 'data') {
      valores[nome] = nascimentoValido(valor)
        ? valor
        : null;
    } else if (tipo === 'status') {
      valores[nome] = ['Ativo', 'Inativo', 'Alta'].includes(valor) ? valor : null;
    }
    const campoOpcional = tipo === 'telefone' || tipo === 'opcional' || tipo === 'opcional_email';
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

rotasPerfil.get('/fisioterapeuta', exigirAutenticacao, async (req, res, next) => {
  try {
    const [[fisioterapeuta]] = await banco.execute(
      'SELECT id,nome,email,crefito FROM fisioterapeutas WHERE id=? AND ativo=TRUE LIMIT 1',
      [req.usuario.id]
    );
    if (!fisioterapeuta) return res.status(404).json({ erro: 'Perfil não encontrado.' });

    const [pacientes] = await banco.execute(
      `SELECT ${colunasCadastro} FROM pacientes WHERE fisioterapeuta_id=? ORDER BY nome,id`,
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
      paciente.revisao = revisaoCadastro(paciente);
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
  if (!valores) return res.status(400).json({ erro: 'Confira o nome e o CREFITO. Use a confirmação de e-mail para trocar o acesso.' });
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

function atualizarPaciente(situacao) {
  return async (req, res, next) => {
    const pacienteId = idPositivo(req.params.id);
    const body = req.body;
    if (!pacienteId || !body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({ erro: 'Informe dados válidos para o paciente.' });
    }
    const { motivo, confirmado, ...dados } = body;
    const campos = situacao ? { status: { coluna: 'status', tipo: 'status' } } : camposPaciente;
    const valores = validarCampos(dados, campos);
    if (!valores || (!situacao && confirmado !== undefined)) {
      const telefoneInvalido = ['telefone','telefone_familiar'].find(k => dados[k] && !normalizarContato(dados[k]));
      let erro = telefoneInvalido
        ? 'Confira o telefone ' + (telefoneInvalido === 'telefone' ? 'do paciente' : 'de emergência') + ', incluindo o DDD.'
        : 'Confira os dados informados. Altere a situação do paciente separadamente.';
      if (dados.data_nascimento !== undefined && !nascimentoValido(dados.data_nascimento)) erro = 'Confira a data de nascimento. Ela deve ser válida e não pode estar no futuro.';
      if (dados.email && !emailValido(dados.email)) erro = 'Confira o e-mail de contato do paciente.';
      return res.status(400).json({ erro });
    }
    const justificativa = texto(motivo, 250);
    if ((situacao && confirmado !== true) || ((situacao || motivo !== undefined || 'patologia_principal' in dados)
      && (!justificativa || justificativa.length < 8))) {
      return res.status(400).json({ erro: 'Confirme a alteração e descreva o motivo em 8 a 250 caracteres.' });
    }
    const revisao = req.headers?.['if-match'];
    if (!revisao) return res.status(428).json({ erro: 'Reabra o perfil para conferir a versão atual do cadastro.' });
    let conexao;
    try {
      conexao = await banco.getConnection();
      await conexao.beginTransaction();
      const [[paciente]] = await conexao.execute(
        `SELECT ${colunasCadastro} FROM pacientes WHERE id=? AND fisioterapeuta_id=? FOR UPDATE`,
        [pacienteId, req.usuario.id]
      );
      if (!paciente) {
        await conexao.rollback();
        return res.status(404).json({ erro: 'Paciente não encontrado.' });
      }
      if (revisao !== '"' + revisaoCadastro(paciente) + '"') {
        await conexao.rollback();
        return res.status(409).json({ erro: 'Cadastro alterado em outra tela. Recarregue e confira os dados antes de salvar.' });
      }
      const alteracoes = Object.fromEntries(Object.entries(valores).filter(([k,v]) => v !== paciente[k]));
      if (!Object.keys(alteracoes).length) {
        await conexao.rollback();
        return res.json({ mensagem: 'O cadastro já estava atualizado.' });
      }
      if (situacao) {
        if (paciente.status === 'Alta' && valores.status !== 'Ativo') {
          await conexao.rollback();
          return res.status(409).json({ erro: 'O paciente já recebeu alta. Apenas a reativação está disponível.' });
        }
        // Cadastros legados podem ter rotinas ainda ativas e convites pendentes.
        // Ao retornar, aplicar a política do estado anterior sem inventar datas retroativas.
        const politica = valores.status === 'Ativo' ? paciente.status : valores.status;
        await aplicarSituacao(conexao, req.usuario.id, pacienteId, politica, justificativa);
      }
      const atualizacao = montarAtualizacao(alteracoes, campos);
      await conexao.execute(
        `UPDATE pacientes SET ${atualizacao.sql} WHERE id=? AND fisioterapeuta_id=?`,
        [...atualizacao.parametros, pacienteId, req.usuario.id]
      );
      await registrarAlteracoes(conexao, req.usuario.id, paciente, alteracoes, justificativa || 'Correção cadastral');
      await conexao.commit();
      res.json({ mensagem: situacao ? 'Situação atualizada.' : 'Cadastro do paciente atualizado.' });
    } catch (erro) {
      if (conexao) await conexao.rollback();
      if (erro.code === 'ER_DUP_ENTRY') return res.status(409).json({ erro: 'E-mail já cadastrado para outro paciente.' });
      next(erro);
    } finally {
      conexao?.release();
    }
  };
}

rotasPerfil.patch('/pacientes/:id', exigirAutenticacao, atualizarPaciente(false));
rotasPerfil.patch('/pacientes/:id/situacao', exigirAutenticacao, atualizarPaciente(true));

function contaSomenteLeitura(_req, res) {
  return res.status(403).json({ erro: 'Conta individual somente para consulta. Gerencie o vínculo no acompanhamento do paciente.' });
}
rotasPerfil.patch('/pacientes/:id/contas/:contaId', exigirAutenticacao, contaSomenteLeitura);
rotasPerfil.patch('/familiares/:id', exigirAutenticacao, contaSomenteLeitura);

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
