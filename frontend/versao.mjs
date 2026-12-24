import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const pasta = fileURLToPath(new URL('.', import.meta.url));
const { version } = JSON.parse(readFileSync(new URL('package.json', import.meta.url), 'utf8'));

function revisaoGit() {
  try {
    return execFileSync('git', ['rev-parse', '--short=8', 'HEAD'], {
      cwd: pasta, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 2500,
    }).trim();
  } catch {
    return '';
  }
}

export function metadados(env, mode, comando) {
  const revisao = env.VITE_REVISAO?.trim() || revisaoGit();
  const ambiente = ['homologacao', 'homologação', 'staging'].includes(env.VITE_AMBIENTE || mode)
    ? 'Homologação' : comando === 'build' ? 'Produção' : 'Desenvolvimento';
  return {
    versao: version,
    ambiente,
    revisao: /^[0-9a-f]{7,40}$/i.test(revisao) ? revisao.slice(0, 8) : '',
    data: new Date().toISOString(),
    compilado: comando === 'build',
  };
}
