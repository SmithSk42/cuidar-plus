const express = require('express');
const bcrypt = require('bcryptjs');
const banco = require('../banco/conexao');
const { consultarConvite, cadastrarComConvite } = require('../services/convites-profissionais');
const rotasConvitesProfissionais = express.Router();

// O token é enviado no corpo da requisição, não no caminho ou na query string.
rotasConvitesProfissionais.post('/validar', async (req, res, next) => {
  try {
    const convite = await consultarConvite(banco, req.body?.token);
    if (!convite) return res.status(410).json({ erro: 'Convite inválido, expirado ou já utilizado. Solicite outro à equipe do Cuidar+.' });
    return res.json({ email: convite.email, email_vinculado: convite.email !== null });
  } catch (erro) { next(erro); }
});
rotasConvitesProfissionais.post('/cadastrar', async (req, res, next) => {
  try {
    const { status, ...resultado } = await cadastrarComConvite(banco, req.body?.token, req.body, senha => bcrypt.hash(senha, 12));
    return res.status(status).json(resultado);
  } catch (erro) { next(erro); }
});
module.exports = { rotasConvitesProfissionais };
