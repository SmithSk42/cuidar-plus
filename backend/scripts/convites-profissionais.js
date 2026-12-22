
require('dotenv').config();
const { isIP } = require('node:net');
const banco = require('../src/banco/conexao');

const {
  gerarToken,
  hashToken,
  emailDoConvite
} = require('../src/services/convites-profissionais');

const {
  emailValido,
  idPositivo
} = require('../src/utilitarios/validacao');

function validarOrigem(valor) {
  const origem = new URL(valor);
  const host = origem.hostname;
  const partes = host.split('.').map(Number);

  const ipPrivado = isIP(host) === 4 && (
      partes[0] === 10 ||
      (partes[0] === 172 && partes[1] >= 16 && partes[1] <= 31) ||
      (partes[0] === 192 && partes[1] === 168)
  );

  const local =
      ['localhost', '127.0.0.1', '[::1]'].includes(host) ||
      ipPrivado;

  if (
      origem.username ||
      origem.password ||
      origem.pathname !== '/' ||
      origem.search ||
      origem.hash ||
      (
          origem.protocol !== 'https:' &&
          !(origem.protocol === 'http:' && local)
      )
  ) {
    throw new Error(
        'Configure ORIGEM_PUBLICA_FRONTEND com HTTPS, localhost ou IP privado para teste.'
    );
  }

  return origem.origin;
}

async function principal() {
  const [acao, argumento] = process.argv.slice(2);

  if (acao === 'gerar') {
    const email = emailDoConvite(argumento);

    const origem = validarOrigem(
        process.env.ORIGEM_PUBLICA_FRONTEND ||
        'http://localhost:5173'
    );

    if (email !== null) {
      const [contas] = await banco.execute(
          'SELECT id FROM fisioterapeutas WHERE email=? LIMIT 1',
          [email]
      );

      if (contas.length) {
        throw new Error(
            'Este e-mail já possui conta profissional.'
        );
      }
    }

    const token = gerarToken();

    const [registro] = await banco.execute(
        `INSERT INTO convites_profissionais
       (email, token_hash, expira_em)
       VALUES (?,?,DATE_ADD(NOW(),INTERVAL 48 HOUR))`,
        [email, hashToken(token)]
    );

    console.log(
        `Convite #${registro.insertId} — válido por 48 horas, uso único.\n` +
        `${email === null ? 'Sem e-mail predefinido.' : 'E-mail vinculado: ' + email}\n` +
        `${origem}/cadastro-profissional#${token}\n` +
        'Copie e envie apenas à pessoa convidada. O link não será exibido novamente.'
    );

  } else if (acao === 'listar') {
    const [linhas] = await banco.query(`
      SELECT id,
        COALESCE(email,'Sem e-mail predefinido') AS email,
        criado_em,
        expira_em,
        CASE
          WHEN usado_em IS NOT NULL THEN 'Utilizado'
          WHEN revogado_em IS NOT NULL THEN 'Revogado'
          WHEN expira_em <= NOW() THEN 'Expirado'
          ELSE 'Pendente'
        END AS status
      FROM convites_profissionais
      ORDER BY id DESC
    `);

    console.table(linhas);

  } else if (acao === 'revogar') {
    const id = idPositivo(argumento);

    if (!id) {
      throw new Error('Informe o ID numérico do convite.');
    }

    const [resultado] = await banco.execute(
        `UPDATE convites_profissionais
       SET revogado_em=NOW()
       WHERE id=?
       AND usado_em IS NULL
       AND revogado_em IS NULL
       AND expira_em>NOW()`,
        [id]
    );

    console.log(
        resultado.affectedRows === 1
            ? 'Convite revogado.'
            : 'Nenhum convite pendente encontrado com esse ID.'
    );

  } else if (acao === 'desativar-conta') {
    const email = emailValido(argumento);

    if (!email) {
      throw new Error('Informe o e-mail da conta profissional.');
    }

    const [resultado] = await banco.execute(
        'UPDATE fisioterapeutas SET ativo=FALSE WHERE email=? AND ativo=TRUE',
        [email]
    );

    console.log(
        resultado.affectedRows === 1
            ? 'Conta profissional desativada. Registros preservados.'
            : 'Nenhuma conta ativa encontrada.'
    );

  } else {
    throw new Error(
        'Uso: npm run convite:profissional -- gerar [email] | listar | revogar ID | desativar-conta email'
    );
  }
}

principal()
    .catch(erro => {
      console.error(
          'Falha:',
          erro.code
              ? `Código ${erro.code}. Confira a conexão e a migração do banco.`
              : erro.message
      );

      process.exitCode = 1;
    })
    .finally(() => banco.end());
