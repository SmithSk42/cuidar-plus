import LogoCuidar from '../componentes/LogoCuidar.jsx';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { apiRequest } from '../servicos/api.js';
import { mascararCrefito } from '../utilitarios/crefito.js';
import './login-fisioterapeuta.css';
import './cadastro-profissional.css';

function Icone({ nome }) { return <span className="material-symbols-outlined" aria-hidden="true">{nome}</span>; }

export default function CadastroProfissional() {
  const localizacao = useLocation();
  const token = localizacao.hash.slice(1);
  const [estado, definirEstado] = useState('verificando');
  const [erro, definirErro] = useState('');
  const [dados, definirDados] = useState({ nome: '', crefito: '', email: '', senha: '', confirmacao: '' });
  const [emailVinculado, definirEmailVinculado] = useState(false);
  const [enviando, definirEnviando] = useState(false);
  const [mostrarSenha, definirMostrarSenha] = useState(false);

  useEffect(() => {
    let ativo = true;
    const controlador = new AbortController();
    definirEstado('verificando'); definirErro('');
    definirEmailVinculado(false);
    definirDados({ nome: '', crefito: '', email: '', senha: '', confirmacao: '' });
    if (!/^[a-f0-9]{64}$/.test(token)) {
      definirEstado('invalido'); definirErro('Abra o link de convite enviado pela equipe do Cuidar+.');
      return;
    }
    apiRequest('/api/convites-profissionais/validar', { method: 'POST', body: { token }, signal: controlador.signal })
      .then(resposta => { if (ativo) { definirEmailVinculado(resposta.email_vinculado ?? Boolean(resposta.email)); definirDados(d => ({ ...d, email: resposta.email ?? '' })); definirEstado('pronto'); } })
      .catch(e => { if (ativo) { definirEstado('invalido'); definirErro(e.message); } });
    return () => { ativo = false; controlador.abort(); };
  }, [token]);

  function alterar(campo, valor) { definirDados(d => ({ ...d, [campo]: valor })); }
  function alterarCrefito(evento) {
    const input = evento.currentTarget;
    const resultado = mascararCrefito(input.value, input.selectionStart);
    alterar('crefito', resultado.valor);
    requestAnimationFrame(() => {
      if (document.activeElement === input) input.setSelectionRange(resultado.cursor, resultado.cursor);
    });
  }
  async function cadastrar(evento) {
    evento.preventDefault();
    if (enviando || estado !== 'pronto') return;
    definirErro('');
    if (dados.senha !== dados.confirmacao) { definirErro('As senhas não coincidem.'); return; }
    if (dados.senha.length < 12 || new TextEncoder().encode(dados.senha).length > 72) {
      definirErro('Use uma senha de pelo menos 12 caracteres e no máximo 72 bytes.'); return;
    }
    definirEnviando(true);
    try {
      await apiRequest('/api/convites-profissionais/cadastrar', { method: 'POST', body: { ...dados, token } });
      definirDados({ nome: '', crefito: '', email: '', senha: '', confirmacao: '' });
      // Retira o segredo da barra de endereço sem disparar uma nova navegação.
      window.history.replaceState(window.history.state, '', '/cadastro-profissional');
      definirEstado('concluido');
    } catch (e) {
      definirErro(e.message);
      if (e.status === 410) definirEstado('invalido');
    } finally { definirEnviando(false); }
  }

  return <main className="cp-login cp-cadastro-profissional">
    <section className="cp-login-apresentacao" aria-label="Apresentação do Cuidar+">
      <div className="cp-login-fundo" aria-hidden="true" />
      <div className="cp-login-topo">
        <div className="cp-login-marca"><LogoCuidar tamanho={48}/><div><strong>Cuidar+</strong><small>Cuidado além da clínica</small></div></div>
        <span className="cp-login-identificacao"><Icone nome="shield" /> Portal profissional</span>
      </div>
      <div className="cp-login-conteudo-marca">
        <span className="cp-login-selo"><Icone nome="vital_signs" /> Plataforma Integrada de Cuidados Clínicos</span>
        <h1>O cuidado continua além da consulta.</h1>
        <p>Organize as rotinas de reabilitação e acompanhe a evolução de seus pacientes em um único ambiente.</p>
        <div className="cp-login-recursos"><div><span className="cp-login-recurso-icone"><Icone nome="verified_user" /></span><span><strong>Acesso individual</strong><small>Cadastro profissional por convite</small></span></div></div>
      </div>
      <div className="cp-login-rodape-marca"><LogoCuidar tamanho={18}/> Cuidar+ · Acompanhamento fisioterapêutico</div>
    </section>
    <section className="cp-login-painel" aria-label="Cadastro profissional">
      <div className="cp-login-marca-mobile"><LogoCuidar tamanho={36}/><strong>Cuidar+</strong><span>Cadastro profissional</span></div>
      <div className="cp-login-formulario-conteudo">
        <span className="cp-login-etiqueta"><Icone nome="lock" /> Convite profissional</span>
        <h2>{estado === 'concluido' ? 'Conta criada!' : 'Crie sua conta profissional'}</h2>
        <p className="cp-login-introducao">{estado === 'concluido' ? 'Seu cadastro foi concluído. Utilize seu e-mail e senha para entrar.' : 'Preencha seus dados para acessar a plataforma de acompanhamento fisioterapêutico.'}</p>
        {erro && <div className="cp-login-aviso cp-login-erro" role="alert">{erro}</div>}
        {estado === 'verificando' && <p role="status">Validando seu convite…</p>}
        {estado === 'pronto' && <form className="cp-login-form" onSubmit={cadastrar}>
          <label htmlFor="cad-nome">Nome completo</label>
          <div className="cp-login-campo"><Icone nome="person"/><input id="cad-nome" autoComplete="name" maxLength={100} value={dados.nome} onChange={e=>alterar('nome',e.target.value)} required placeholder="Seu nome completo" /></div>
          <label htmlFor="cad-crefito">Registro profissional (CREFITO)</label>
          <div className="cp-login-campo"><Icone nome="badge"/><input id="cad-crefito" autoComplete="off" maxLength={22} pattern="CREFITO-[1-9][0-9]?/[1-9][0-9]{0,8}-F" title="Use o formato CREFITO-região/número-F, por exemplo CREFITO-7/123456-F." value={dados.crefito} onChange={alterarCrefito} required placeholder="CREFITO-7/123456-F" aria-describedby="cad-crefito-ajuda" /></div>
          <small id="cad-crefito-ajuda" className="cp-cadastro-crefito-ajuda">Digite região/número (ex.: 7/123456); o prefixo e o sufixo F são aplicados automaticamente.</small>
          <label htmlFor="cad-email">{emailVinculado ? 'E-mail do convite' : 'E-mail profissional'}</label>
          <div className="cp-login-campo"><Icone nome="mail"/><input id="cad-email" type="email" autoComplete="username" maxLength={150} value={dados.email} readOnly={emailVinculado} onChange={e=>{ if (!emailVinculado) alterar('email',e.target.value); }} placeholder="Seu e-mail profissional" required /></div>
          <label htmlFor="cad-senha">Senha de acesso</label>
          <div className="cp-login-campo"><Icone nome="lock"/><input id="cad-senha" type={mostrarSenha?'text':'password'} autoComplete="new-password" minLength={12} maxLength={72} value={dados.senha} onChange={e=>alterar('senha',e.target.value)} required placeholder="Pelo menos 12 caracteres"/><button className="cp-login-mostrar" type="button" aria-label={mostrarSenha?'Ocultar senhas':'Mostrar senhas'} aria-pressed={mostrarSenha} onClick={()=>definirMostrarSenha(v=>!v)}><Icone nome={mostrarSenha?'visibility_off':'visibility'}/></button></div>
          <label htmlFor="cad-confirmacao">Confirmar senha</label>
          <div className="cp-login-campo"><Icone nome="lock"/><input id="cad-confirmacao" type={mostrarSenha?'text':'password'} autoComplete="new-password" minLength={12} maxLength={72} value={dados.confirmacao} onChange={e=>alterar('confirmacao',e.target.value)} required placeholder="Repita sua senha"/></div>
          <div className="cp-cadastro-nota">Ambiente de avaliação: utilize apenas dados fictícios de pacientes.</div>
          <button className="cp-login-entrar" type="submit" disabled={enviando}>{enviando?'Criando conta…':'Criar conta profissional'}<Icone nome="arrow_forward"/></button>
        </form>}
        {estado === 'concluido' && <Link className="cp-login-entrar cp-cadastro-link" to="/login">Entrar na plataforma <Icone nome="arrow_forward"/></Link>}
        {estado === 'invalido' && <div className="cp-login-ajuda"><Icone nome="info"/><span>Se necessário, solicite um novo convite à equipe responsável.</span></div>}
        {estado !== 'concluido' && <div className="cp-login-acesso-paciente">Já possui uma conta? <Link to="/login">Entrar na plataforma <Icone nome="arrow_forward"/></Link></div>}
      </div>
      <footer className="cp-login-rodape">© {new Date().getFullYear()} Cuidar+ · Seus dados devem ser tratados com privacidade.</footer>
    </section>
  </main>;
}
