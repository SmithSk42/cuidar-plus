'use strict';

const bcrypt = require('bcryptjs');
const { randomInt, createHash } = require('node:crypto');
const { emailValido } = require('../utilitarios/validacao');

const resumo = codigo => createHash('sha256').update(codigo).digest('hex');
async function enviarCodigo(email, codigo) {
  const transporte = require('nodemailer').createTransport({
    host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true', requireTLS: true,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
  await transporte.sendMail({
    from: process.env.SMTP_FROM, to: email, subject: 'Confirme seu novo e-mail no Cuidar+',
    text: `Use o código ${codigo} no seu perfil profissional em até 10 minutos. Não compartilhe o código. Se não solicitou a troca, ignore esta mensagem.`
  });
}

// Um desafio por profissional, válido apenas nesta instância do MVP.
// A senha nunca é guardada. Uma reinicialização exige pedir outro código.
function criarTrocaEmail(banco, enviar = enviarCodigo, agora = Date.now) {
  const pendentes = new Map();
  return async function trocar(req, res, next) {
    const id = req.usuario.id;
    const email = emailValido(req.body?.email);
    const { senha, codigo } = req.body || {};
    const negar = (status, erro) => res.status(status).json({ erro });
    if (!email || email === req.usuario.email) return negar(400, 'Informe um novo e-mail válido.');
    for (const [chave, item] of pendentes) if (item.ate <= agora()) pendentes.delete(chave);

    let c;
    try {
      if (codigo === undefined) {
        if (!senha || typeof senha !== 'string' || Buffer.byteLength(senha) > 72) return negar(400, 'Confirme sua senha atual.');
        const [[u]] = await banco.execute('SELECT email,senha_hash,versao_sessao FROM fisioterapeutas WHERE id=? AND ativo=TRUE',[id]);
        if (!u || u.email !== req.usuario.email || !await bcrypt.compare(senha, u.senha_hash)) return negar(403, 'Senha profissional incorreta.');
        const [[outro]] = await banco.execute('SELECT id FROM fisioterapeutas WHERE email=?',[email]);
        if (outro) return negar(409, 'Este e-mail já está em uso.');
        const valor = String(randomInt(10000000, 100000000));
        const item = { email, anterior: u.email, versao: u.versao_sessao, hash: resumo(valor), ate: agora()+600000, chances: 5 };
        pendentes.set(id, item);
        try {
          await enviar(email, valor);
        } catch {
          if (pendentes.get(id) === item) pendentes.delete(id);
          return negar(502, 'Falha ao enviar o código. O e-mail de acesso foi mantido.');
        }
        return res.json({ mensagem: 'Confira o código enviado ao novo e-mail, inclusive na pasta de spam.' });
      }
      const item = pendentes.get(id);
      if (!item || item.email !== email || typeof codigo !== 'string' || !/^\d{8}$/.test(codigo) || item.hash !== resumo(codigo)) {
        if (item && --item.chances <= 0) pendentes.delete(id);
        return negar(400, 'Código inválido ou expirado. Confira o código ou solicite outro.');
      }
      pendentes.delete(id);
      c = await banco.getConnection();
      await c.beginTransaction();
      const [r] = await c.execute(`UPDATE fisioterapeutas SET email=?,versao_sessao=versao_sessao+1
        WHERE id=? AND ativo=TRUE AND email=? AND versao_sessao=?`, [email,id,item.anterior,item.versao]);
      if (!r.affectedRows) {
        await c.rollback();
        return negar(409, 'Conta alterada. Entre novamente e solicite outro código.');
      }
      await c.execute("UPDATE recuperacoes_senha SET usado_em=NOW() WHERE perfil='profissional' AND usuario_id=? AND usado_em IS NULL",[id]);
      await c.execute(`INSERT INTO auditoria_acessos(tipo_ator,ator_id,acao,recurso,recurso_id)
        VALUES('Fisioterapeuta',?,'Confirmou novo e-mail','fisioterapeutas',?)`, [id,String(id)]);
      await c.commit();
      return res.json({ confirmado: true, mensagem: 'E-mail confirmado. Entre novamente com o novo endereço.' });
    } catch (e) {
      if (c) await c.rollback();
      if (e.code === 'ER_DUP_ENTRY') return negar(409, 'Este e-mail já está em uso.');
      next(e);
    } finally {
      c?.release();
    }
  };
}
module.exports = { criarTrocaEmail };
