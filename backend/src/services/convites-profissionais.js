const { randomBytes, createHash } = require('node:crypto');
const { normalizarCrefito } = require('../utilitarios/crefito');
const { texto, emailValido } = require('../utilitarios/validacao');

function gerarToken() { return randomBytes(32).toString('hex'); }
function hashToken(token) {
  return typeof token === 'string' && /^[a-f0-9]{64}$/.test(token)
    ? createHash('sha256').update(token).digest('hex') : null;
}
// Apenas a ausência do argumento cria um convite sem e-mail vinculado.
function emailDoConvite(argumento) {
  if (argumento === undefined) return null;
  const email = emailValido(argumento);
  if (!email) throw new Error('E-mail inválido. Informe um endereço válido ou omita o argumento.');
  return email;
}
function conviteAceitaEmail(convite, email) {
  return Boolean(convite && (convite.email === null ||
    (typeof convite.email === 'string' && convite.email.toLowerCase() === email)));
}
function validarCadastro(dados) {
  const nome = texto(dados?.nome, 100);
  const email = emailValido(dados?.email);
  const senha = dados?.senha;
  const crefito = normalizarCrefito(dados?.crefito);
  // bcrypt considera no máximo 72 bytes, não 72 caracteres.
  if (!nome || !email || !crefito ||
      typeof senha !== 'string' || senha.length < 12 || Buffer.byteLength(senha, 'utf8') > 72 || senha !== dados?.confirmacao) return null;
  return { nome, email, senha, crefito };
}
const consultaConvite = `SELECT id,email FROM convites_profissionais
  WHERE token_hash=? AND usado_em IS NULL AND revogado_em IS NULL AND expira_em > NOW()`;

async function consultarConvite(banco, token) {
  const hash = hashToken(token);
  if (!hash) return null;
  const [linhas] = await banco.execute(consultaConvite, [hash]);
  return linhas[0] || null;
}

async function cadastrarComConvite(banco, token, dados, gerarHashSenha) {
  const hash = hashToken(token);
  if (!hash) return { status: 410, erro: 'Convite inválido, expirado ou já utilizado.' };
  const cadastro = validarCadastro(dados);
  if (!cadastro) return { status: 400, erro: 'Confira nome, e-mail, CREFITO (ex.: CREFITO-7/123456-F) e a confirmação da senha (mínimo de 12 caracteres e máximo de 72 bytes).' };
  const conviteInicial = await consultarConvite(banco, token);
  if (!conviteAceitaEmail(conviteInicial, cadastro.email)) return { status: 410, erro: 'Convite inválido, expirado ou já utilizado.' };
  const senhaHash = await gerarHashSenha(cadastro.senha);
  const conexao = await banco.getConnection();
  try {
    await conexao.beginTransaction();
    const [linhas] = await conexao.execute(consultaConvite + ' FOR UPDATE', [hash]);
    const convite = linhas[0];
    if (!conviteAceitaEmail(convite, cadastro.email)) {
      await conexao.rollback();
      return { status: 410, erro: 'Convite inválido, expirado ou já utilizado.' };
    }
    const [conta] = await conexao.execute('INSERT INTO fisioterapeutas (nome,crefito,email,senha_hash,ativo) VALUES (?,?,?,?,TRUE)',
      [cadastro.nome, cadastro.crefito, cadastro.email, senhaHash]);
    const [alteracao] = await conexao.execute(`UPDATE convites_profissionais SET usado_em=NOW(), fisioterapeuta_id=?
      WHERE id=? AND usado_em IS NULL AND revogado_em IS NULL AND expira_em > NOW()`, [conta.insertId, convite.id]);
    if (alteracao.affectedRows !== 1) {
      await conexao.rollback();
      return { status: 410, erro: 'Convite inválido, expirado ou já utilizado.' };
    }
    await conexao.commit();
    return { status: 201, mensagem: 'Conta criada. Entre com seu e-mail e senha.' };
  } catch (erro) {
    await conexao.rollback();
    if (erro.code === 'ER_DUP_ENTRY') return { status: 409, erro: 'Já existe uma conta com este e-mail ou CREFITO. Procure a equipe do Cuidar+.' };
    throw erro;
  } finally { conexao.release(); }
}
module.exports = { gerarToken, hashToken, emailDoConvite, validarCadastro, consultarConvite, cadastrarComConvite };
