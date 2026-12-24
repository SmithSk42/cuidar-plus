import { telefoneContato } from '../servicos/telefoneContato.mjs';

export const categorias = [
  'Dificuldade de acesso', 'Cadastro de pacientes', 'Rotinas e exercícios',
  'Registro de atividades', 'Erro no sistema', 'Sugestão de melhoria', 'Outros',
];

const paginas = new Map([
  ['/login', 'Acesso profissional'], ['/cadastro-profissional', 'Cadastro profissional'],
  ['/dashboard', 'Painel profissional'], ['/acompanhamento', 'Acompanhamento'],
  ['/acompanhamento-clinico', 'Acompanhamento clínico'], ['/perfil', 'Perfil profissional'],
  ['/recuperar-senha', 'Recuperação de senha'], ['/visualizacao-dashboard', 'Demonstração'],
]);
const telas = new Map([
  ['entrar', 'Acesso domiciliar'], ['ativar', 'Ativação de convite'], ['inicio', 'Início'],
  ['historico', 'Histórico'], ['medicamentos', 'Medicamentos'], ['exercicios', 'Exercícios'],
  ['checkin', 'Check-in'], ['ocorrencia', 'Ocorrências'], ['perfil', 'Perfil domiciliar'],
]);

// Só rótulos conhecidos podem entrar no resumo. Nunca anexar URL, título do
// documento, sessão, texto do alerta ou valores lidos de campos da página.
export function contextoSeguro(caminho, { tela, papel } = {}) {
  if (papel === 'visitante') return { perfil: 'Visitante', tela: 'Acesso profissional' };
  if (papel === 'profissional') return { perfil: 'Fisioterapeuta', tela: paginas.get(caminho) || 'Painel profissional' };
  if (['/cuidado','/cuidado/ativar','/paciente','/familiar'].includes(caminho)) {
    const perfil = ['Cuidador','Familiar','Paciente','Visitante'].includes(papel) ? papel : 'Acesso domiciliar';
    return { perfil, tela: telas.get(tela) || 'Portal domiciliar' };
  }
  return { perfil: 'Visitante', tela: paginas.get(caminho) || 'Cuidar+' };
}

export function dispositivo(agente = '', toques = 0) {
  const ipad = /iPad/.test(agente) || (/Macintosh/.test(agente) && toques > 1);
  const sistema = ipad ? 'iPadOS' : /iPhone|iPod/.test(agente) ? 'iOS'
    : /Android/.test(agente) ? 'Android' : /Windows/.test(agente) ? 'Windows'
    : /Mac OS/.test(agente) ? 'macOS' : /CrOS/.test(agente) ? 'ChromeOS'
    : /Linux/.test(agente) ? 'Linux' : 'Não identificado';
  const navegador = /Edg(?:e|A|iOS)?\//.test(agente) ? 'Edge'
    : /SamsungBrowser/.test(agente) ? 'Samsung Internet' : /OPR\//.test(agente) ? 'Opera'
    : /Firefox|FxiOS/.test(agente) ? 'Firefox' : /Chrome|CriOS/.test(agente) ? 'Chrome'
    : /Safari/.test(agente) ? 'Safari' : 'Não identificado';
  const tipo = ipad || /Tablet|Android(?!.*Mobile)/i.test(agente) ? 'Tablet'
    : /Mobi|iPhone|iPod/i.test(agente) ? 'Celular' : 'Computador';
  return { sistema, navegador, tipo };
}

const operacoes = new Map([
  ['login', 'Login'], ['dashboard', 'Painel'], ['pacientes','Pacientes'],
  ['acompanhamento-clinico','Acompanhamento clínico'], ['rotinas','Rotinas'],
  ['exercicios','Exercícios'], ['identificacoes','Identificação de cuidadores'],
  ['perfil','Perfil'], ['convites-profissionais','Convite profissional'],
  ['recuperacao','Recuperação de senha'], ['checkins','Check-in'],
  ['ocorrencias','Ocorrências'], ['historico','Histórico'], ['medicamentos','Medicamentos'],
  ['frequencia','Frequência'], ['meu-dia','Atividades do dia'], ['ativar','Ativação'],
  ['sessao','Sessão'], ['aceitar-convite','Convite'], ['convite-status','Convite'],
]);
export function diagnostico(caminho, metodo, resposta) {
  const partes = caminho.split(/[?#]/, 1)[0].split('/');
  const recurso = partes.slice(2).reverse().map(parte => operacoes.get(parte)).find(Boolean) || 'Sistema';
  const acao = ['POST','PUT','PATCH','DELETE'].includes(metodo) ? metodo : 'GET';
  const id = resposta?.headers?.get('X-Request-ID') || '';
  return {
    operacao: recurso + ' (' + acao + ')',
    resultado: resposta ? 'HTTP ' + resposta.status : 'Falha de conexão',
    referencia: /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id) ? id : '',
    momento: new Date().toLocaleString('pt-BR'),
  };
}

export const limite = 600;
export function validarDescricao(texto) {
  if (!texto.trim()) return 'Descreva brevemente o problema ou a sugestão.';
  if (texto.length > limite) return 'Use até 600 caracteres.';
  // Proteção adicional para colagens acidentais. Não substitui a revisão humana.
  if (/https?:\/\/|www\.|\S+@\S+\.\S+|[a-f0-9]{32,}|\beyJ[\w-]+\.|\bBearer\s|(?:\d[\s().+-]*){8}|\b(?:senha|token|código)\s*[:=]\s*\S/i.test(texto)) {
    return 'Remova links, contatos, documentos, códigos e credenciais antes de continuar.';
  }
  return '';
}

export function mensagemSuporte({categoria,descricao,contexto,aparelho,versao,momento,falha,tecnicos}) {
  const linhas = ['Cuidar+ | Suporte técnico', 'Categoria: ' + categoria, '', descricao.trim()];
  if (tecnicos) {
    linhas.push('', 'Perfil: ' + contexto.perfil, 'Tela: ' + contexto.tela,
      'Versão: ' + versao, 'Dispositivo: ' + aparelho.tipo,
      'Sistema: ' + aparelho.sistema, 'Navegador: ' + aparelho.navegador,
      'Data e hora local: ' + (falha?.momento || momento));
    if (falha) {
      linhas.push('Operação: ' + falha.operacao, 'Resultado: ' + falha.resultado);
      if (falha.referencia) linhas.push('Referência: ' + falha.referencia);
    }
  }
  return linhas.join('\n');
}

export function linkSuporte(numero, mensagem) {
  const destino = telefoneContato(numero);
  if (!destino || !/^55[1-9]\d(?:[2-5]\d{7}|9\d{8})$/.test(destino) || !mensagem.trim()) return null;
  const url = new URL('https://wa.me/' + destino);
  url.searchParams.set('text', mensagem);
  return url.href.replaceAll('+', '%20');
}
