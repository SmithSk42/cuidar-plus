require('dotenv').config();
const banco = require('../src/banco/conexao');
const { gerarToken, hashToken, emailDoConvite } = require('../src/services/convites-profissionais');
const { emailValido, idPositivo } = require('../src/utilitarios/validacao');

async function principal() {
  const [acao, argumento] = process.argv.slice(2);
  if (acao === 'gerar') {
    const email = emailDoConvite(argumento);
    const origem = new URL(process.env.ORIGEM_PUBLICA_FRONTEND || 'http://localhost:5173');
    if (origem.username || origem.password || origem.pathname !== '/' || origem.search || origem.hash ||
      (origem.protocol !== 'https:' && !(origem.protocol === 'http:' && ['localhost','127.0.0.1'].includes(origem.hostname)))) {
      throw new Error('Configure ORIGEM_PUBLICA_FRONTEND com uma origem HTTPS válida (ou localhost para teste).');
    }
    if (email !== null) {
      const [contas] = await banco.execute('SELECT id FROM fisioterapeutas WHERE email=? LIMIT 1', [email]);
      if (contas.length) throw new Error('Este e-mail já possui conta profissional.');
    }
    const token = gerarToken();
    const [registro] = await banco.execute(`INSERT INTO convites_profissionais (email,token_hash,expira_em)
      VALUES (?,?,DATE_ADD(NOW(),INTERVAL 48 HOUR))`, [email, hashToken(token)]);
    console.log(`Convite #${registro.insertId} — válido por 48 horas, uso único.\n${email === null ? 'Sem e-mail predefinido.' : 'E-mail vinculado: ' + email}\n${origem.origin}/cadastro-profissional#${token}\nCopie e envie apenas à pessoa convidada. O link não será exibido novamente.`);
  } else if (acao === 'listar') {
    const [linhas] = await banco.query(`SELECT id,COALESCE(email,'Sem e-mail predefinido') AS email,criado_em,expira_em,CASE
      WHEN usado_em IS NOT NULL THEN 'Utilizado' WHEN revogado_em IS NOT NULL THEN 'Revogado'
      WHEN expira_em <= NOW() THEN 'Expirado' ELSE 'Pendente' END AS status FROM convites_profissionais ORDER BY id DESC`);
    console.table(linhas);
  } else if (acao === 'revogar') {
    const id = idPositivo(argumento);
    if (!id) throw new Error('Informe o ID numérico do convite.');
    const [resultado] = await banco.execute('UPDATE convites_profissionais SET revogado_em=NOW() WHERE id=? AND usado_em IS NULL AND revogado_em IS NULL AND expira_em>NOW()', [id]);
    console.log(resultado.affectedRows === 1 ? 'Convite revogado.' : 'Nenhum convite pendente encontrado com esse ID.');
  } else if (acao === 'desativar-conta') {
    const email = emailValido(argumento);
    if (!email) throw new Error('Informe o e-mail da conta profissional.');
    const [resultado] = await banco.execute('UPDATE fisioterapeutas SET ativo=FALSE WHERE email=? AND ativo=TRUE', [email]);
    console.log(resultado.affectedRows === 1 ? 'Conta profissional desativada. Registros preservados.' : 'Nenhuma conta ativa encontrada.');
  } else {
    throw new Error('Uso: npm run convite:profissional -- gerar [email] | listar | revogar ID | desativar-conta email');
  }
}
principal().catch(erro => {
  console.error('Falha:', erro.code ? `Código ${erro.code}. Confira a conexão e a migração do banco.` : erro.message);
  process.exitCode = 1;
}).finally(() => banco.end());
