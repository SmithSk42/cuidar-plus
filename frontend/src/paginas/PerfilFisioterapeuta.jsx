import { mensagemComSuporte } from '../suporte/relato.js';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icone from '../componentes/IconeDashboard.jsx';
import { apiRequest } from '../servicos/api.js';
import { mascararCrefito, padraoCrefito } from '../utilitarios/crefito.js';
import './perfil.css';
import { telefoneContato } from '../servicos/telefoneContato.mjs';

import { camposPaciente, alteracoesPaciente, opcoesPaciente } from '../utilitarios/perfilPaciente.js';

function valorCampo(valor) {
  return valor ?? '';
}

function Campo({ label, value, onChange, onChangeEvento, type = 'text', required = false, maxLength, pattern, title, description }) {
  return <label className="perfil-campo">{label}
    <input
      type={type}
      value={valorCampo(value)}
      onChange={onChangeEvento || (evento => onChange(evento.target.value))}
      required={required}
      maxLength={maxLength}
      pattern={pattern}
      title={title}
    />
    {description && <small className="perfil-ajuda-campo">{description}</small>}
  </label>;
}

function AreaTexto({ label, value, onChange, maxLength }) {
  return <label className="perfil-campo">{label}
    <textarea
      value={valorCampo(value)}
      onChange={evento => onChange(evento.target.value)}
      maxLength={maxLength}
      rows={3}
    />
  </label>;
}

function FormularioFisioterapeuta({ fisioterapeuta, aoSalvar, salvando, ocupado }) {
  const [formulario, definirFormulario] = useState(fisioterapeuta);
  const mudou = formulario.nome.trim() !== fisioterapeuta.nome || formulario.crefito !== fisioterapeuta.crefito;
  const alterar = campo => valor => definirFormulario(atual => ({ ...atual, [campo]: valor }));
  function alterarCrefito(evento) {
    const input = evento.currentTarget;
    const resultado = mascararCrefito(input.value, input.selectionStart);
    alterar('crefito')(resultado.valor);
    requestAnimationFrame(() => {
      if (document.activeElement === input) input.setSelectionRange(resultado.cursor, resultado.cursor);
    });
  }

  return <form className="perfil-formulario" onSubmit={evento => {
    evento.preventDefault();
    if (!mudou || ocupado) return;
    const alteracoes = {};
    if (formulario.nome.trim() !== fisioterapeuta.nome) alteracoes.nome = formulario.nome.trim();
    if (formulario.crefito !== fisioterapeuta.crefito) alteracoes.crefito = formulario.crefito;
    aoSalvar(alteracoes);
  }}>
    <div className="perfil-grade">
      <Campo label="Nome completo" value={formulario.nome} onChange={alterar('nome')} required maxLength={100}/>
      <label className="perfil-campo">E-mail de acesso<input readOnly type="email" value={formulario.email}/></label>
      <Campo label="CREFITO" value={formulario.crefito} onChangeEvento={alterarCrefito} required pattern={padraoCrefito} title="Use o formato CREFITO-região/número-F, por exemplo CREFITO-7/123456-F." description="Digite região/número, como 7/123456. Confira o registro completo antes de salvar."/>
    </div>
    <button className="perfil-botao" type="submit" disabled={ocupado || !mudou}>
      {salvando ? 'Salvando…' : 'Salvar meus dados'}
    </button>
  </form>;
}

function TrocaEmail({ token, aoConfirmar }) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [codigo, setCodigo] = useState('');
  const [aguardando, setAguardando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [erro, setErro] = useState('');
  async function enviar(e) {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErro('');
    try {
      const r = await apiRequest('/api/perfil/fisioterapeuta/email', {
        token, method: 'PATCH', body: aguardando ? { email, codigo } : { email, senha }
      });
      if (r.confirmado) return aoConfirmar(email, r.mensagem);
      setAguardando(true);
      setAviso(r.mensagem);
    } catch (falha) {
      setErro(mensagemComSuporte(falha));
    } finally {
      setSenha('');
      setEnviando(false);
    }
  }
  return <details className="perfil-registro">
    <summary>Trocar e-mail de acesso</summary>
    <form className="perfil-formulario" onSubmit={enviar}>
      <p className="perfil-nota">A confirmação encerra as sessões anteriores. Entre novamente com o novo endereço.</p>
      {aguardando ? <>
        <p role="status">{aviso} O código para {email} vale por 10 minutos.</p>
        <label className="perfil-campo">Código de 8 dígitos
          <input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}" value={codigo} onChange={e=>setCodigo(e.target.value)}/>
        </label>
        <button type="button" className="perfil-voltar" disabled={enviando} onClick={()=>{
          setCodigo(''); setAguardando(false); setErro('');
        }}>Voltar ou pedir outro código</button>
      </> : <div className="perfil-grade">
        <Campo label="Novo e-mail" value={email} onChange={setEmail} type="email" required maxLength={150}/>
        <label className="perfil-campo">Senha atual
          <input required type="password" autoComplete="current-password" value={senha} onChange={e=>setSenha(e.target.value)}/>
        </label>
      </div>}
      {erro && <div className="perfil-mensagem erro" role="alert">{erro}</div>}
      <button className="perfil-botao" disabled={enviando}>{enviando ? 'Aguarde…' : aguardando ? 'Confirmar novo e-mail' : 'Enviar código'}</button>
    </form>
  </details>;
}

function SituacaoPaciente({ paciente, salvar, ocupado, editando }) {
  const [destino, definirDestino] = useState('');
  const [motivo, definirMotivo] = useState('');
  const [confirmado, definirConfirmado] = useState(false);
  const opcoes = paciente.status === 'Alta' ? ['Ativo'] : ['Ativo','Inativo','Alta'].filter(v => v !== paciente.status);
  const efeitos = {
    Alta: 'Encerra rotinas vigentes e futuras, revoga os acessos deste paciente e cancela os convites pendentes. Mantém o histórico e os alertas.',
    Inativo: 'Pausa as rotinas ativas, bloqueia o acesso ao paciente e cancela convites pendentes. Mantém os vínculos para revisão no retorno.',
    Ativo: paciente.status === 'Alta'
      ? 'Os acessos anteriores ficam revogados e as rotinas antigas encerradas. Configure novos acessos e rotinas.'
      : 'Os vínculos preservados voltarão a ter acesso. Rotinas ficam pausadas e eventuais convites antigos serão cancelados. Confira os acessos no acompanhamento clínico antes de confirmar. Retome as rotinas desejadas separadamente.'
  };
  return <details className="perfil-registro perfil-situacao">
    <summary>Alterar situação <span>{paciente.status}</span></summary>
    {editando ? <p className="perfil-nota">Salve ou desfaça as edições do cadastro primeiro.</p> :
      <form className="perfil-formulario" onSubmit={e=>{
        e.preventDefault();
        if (destino && confirmado && !ocupado) salvar({ status: destino, motivo, confirmado }, true);
      }}>
        <label className="perfil-campo">Nova situação
          <select required value={destino} onChange={e=>{definirDestino(e.target.value); definirMotivo(''); definirConfirmado(false);}}>
            <option value="">Selecione…</option>
            {opcoes.map(v=><option key={v} value={v}>{v === 'Ativo' ? 'Reativar' : v === 'Alta' ? 'Dar alta' : 'Inativar'}</option>)}
          </select>
        </label>
        {destino && <>
          <p className="perfil-nota-geral">{efeitos[destino]}</p>
          <label className="perfil-campo">Motivo da mudança
            <input required minLength={8} maxLength={250} value={motivo} onChange={e=>definirMotivo(e.target.value)}/>
          </label>
          <label><input type="checkbox" required checked={confirmado} onChange={e=>definirConfirmado(e.target.checked)}/> Conferi os acessos e confirmo a mudança para {paciente.nome}.</label>
          <button className="perfil-botao" disabled={ocupado || !confirmado || motivo.trim().length < 8}>Confirmar mudança</button>
        </>}
      </form>}
  </details>;
}

export function FormularioPaciente({ paciente, aoSalvar, salvando, ocupado }) {
  const [formulario, definirFormulario] = useState(() => camposPaciente(paciente));
  const [motivo, definirMotivo] = useState('');
  const alteracoes = alteracoesPaciente(paciente, formulario);
  const editando = Object.keys(alteracoes).length > 0;
  const telefoneInvalido = ['telefone', 'telefone_familiar'].find(campo => alteracoes[campo] && !telefoneContato(alteracoes[campo]));
  const justificar = Object.hasOwn(alteracoes, 'patologia_principal');
  const alterar = campo => valor => definirFormulario(atual => ({ ...atual, [campo]: valor }));

  return <><form className="perfil-formulario" onSubmit={evento => {
    evento.preventDefault();
    if (!editando || ocupado || telefoneInvalido) return;
    aoSalvar(justificar ? { ...alteracoes, motivo } : alteracoes);
  }}>
    <div className="perfil-grade">
      <Campo label="Nome completo" value={formulario.nome} onChange={alterar('nome')} required maxLength={100}/>
      <Campo label="Data de nascimento" value={formulario.data_nascimento} onChange={alterar('data_nascimento')} type="date" required/>
      <Campo label="Nome preferido" value={formulario.nome_preferido} onChange={alterar('nome_preferido')} maxLength={100}/>
      <Campo label="Médico acompanhante" value={formulario.medico_acompanhante} onChange={alterar('medico_acompanhante')} maxLength={150}/>
      <Campo label="E-mail de contato" description="Este endereço não altera o login no portal." value={formulario.email} onChange={alterar('email')} type="email" maxLength={150}/>
      <Campo label="Telefone" description="Informe o DDD e o número." value={formulario.telefone} onChange={alterar('telefone')} type="tel" maxLength={20}/>
      <Campo label="Patologia principal" value={formulario.patologia_principal} onChange={alterar('patologia_principal')} required maxLength={100}/>
      <Campo label="Contato familiar de emergência" value={formulario.nome_familiar} onChange={alterar('nome_familiar')} maxLength={100}/>
      <Campo label="Telefone do contato de emergência" value={formulario.telefone_familiar} onChange={alterar('telefone_familiar')} type="tel" maxLength={20}/>
      <AreaTexto label="Objetivo geral" value={formulario.objetivo_geral} onChange={alterar('objetivo_geral')} maxLength={500}/>
      <AreaTexto label="Observações visíveis ao paciente" value={formulario.observacoes_cadastro} onChange={alterar('observacoes_cadastro')} maxLength={500}/>
    </div>
    <p className="perfil-nota">Use o espaço de anotações restritas para informações internas. A meta funcional ativa tem prioridade sobre o objetivo geral no painel.</p>
    {Boolean(formulario.nome_familiar.trim()) !== Boolean(formulario.telefone_familiar.trim()) &&
      <p className="perfil-nota-geral">Contato de emergência incompleto. Confira o nome e o telefone com DDD.</p>}
    {justificar && <label className="perfil-campo">Motivo da alteração da patologia
      <input required minLength={8} maxLength={250} value={motivo} onChange={e=>definirMotivo(e.target.value)}/>
    </label>}
    {telefoneInvalido && <p role="alert" className="perfil-mensagem erro">Confira o telefone {telefoneInvalido === 'telefone' ? 'do paciente' : 'de emergência'} com DDD.</p>}
    <div className="perfil-acoes">
      <button className="perfil-botao" type="submit" disabled={ocupado || Boolean(telefoneInvalido) || !editando || (justificar && motivo.trim().length < 8)}>
        {salvando ? 'Salvando…' : 'Salvar cadastro do paciente'}
      </button>
      {editando && <button type="button" disabled={ocupado} className="perfil-voltar" onClick={()=>{
        definirFormulario(camposPaciente(paciente)); definirMotivo('');
      }}>Desfazer edições</button>}
    </div>
  </form>
  <SituacaoPaciente paciente={paciente} salvar={aoSalvar} ocupado={ocupado} editando={editando}/>
  </>;
}

function Aviso({ retorno, alvo }) {
  if (retorno?.alvo !== alvo) return null;
  return <div role={retorno.erro ? 'alert' : 'status'} className={'perfil-mensagem ' + (retorno.erro ? 'erro' : 'sucesso')}>{retorno.texto}</div>;
}

export default function PerfilFisioterapeuta({ sessao, aoAtualizarUsuario, aoTrocarEmail }) {
  const [dados, definirDados] = useState(null);
  const [carregando, definirCarregando] = useState(true);
  const [salvando, definirSalvando] = useState('');
  const [erro, definirErro] = useState('');
  const [retorno, definirRetorno] = useState(null);
  const [desatualizado, definirDesatualizado] = useState(false);

  useEffect(() => {
    let ativo = true;
    apiRequest('/api/perfil/fisioterapeuta', { token: sessao.token })
      .then(resposta => {
        if (!ativo) return;
        definirDados(resposta);
        aoAtualizarUsuario?.(resposta.fisioterapeuta);
      })
      .catch(falha => {
        if (ativo) definirErro(mensagemComSuporte(falha));
      })
      .finally(() => {
        if (ativo) definirCarregando(false);
      });
    return () => { ativo = false; };
  }, [sessao.token, aoAtualizarUsuario]);

  async function salvar(alvo, caminho, opcoes) {
    if (salvando || desatualizado) return;
    definirSalvando(alvo);
    definirRetorno(null);
    let gravado = false;
    try {
      const resultado = await apiRequest(caminho, { ...opcoes, token: sessao.token });
      gravado = true;
      const resposta = await apiRequest('/api/perfil/fisioterapeuta', { token: sessao.token });
      // Atualizar apenas o registro salvo para preservar rascunhos de outros pacientes.
      if (alvo === 'fisioterapeuta') {
        definirDados(d => ({ ...d, fisioterapeuta: resposta.fisioterapeuta }));
        aoAtualizarUsuario?.(resposta.fisioterapeuta);
      } else {
        const novo = resposta.pacientes.find(p => p.id === alvo);
        if (!novo) throw new Error('Cadastro indisponível.');
        definirDados(d => ({ ...d, familiares: resposta.familiares, pacientes: d.pacientes.map(p => p.id === alvo ? novo : p) }));
      }
      definirRetorno({ alvo, texto: resultado.mensagem });
    } catch (falha) {
      if (gravado) definirDesatualizado(true);
      definirRetorno({ alvo, erro: true, texto: mensagemComSuporte(falha, gravado
        ? 'Alteração salva. Não foi possível atualizar a tela. Recarregue a página antes de continuar.'
        : falha.message) });
    } finally {
      definirSalvando('');
    }
  }
  const ocupado = Boolean(salvando || desatualizado);

  return <div className="perfil-profissional" data-papel="profissional">
    <header className="perfil-cabecalho">
      <Link to="/dashboard" className="perfil-voltar"><Icone nome="arrow_forward"/> Voltar ao painel</Link>
      <span className="perfil-marca"><Icone nome="person"/> Meu perfil</span>
    </header>
    <main className="perfil-conteudo">
      <div className="perfil-titulo">
        <span className="perfil-eyebrow">CONTA PROFISSIONAL</span>
        <h1>Perfil e cadastros vinculados</h1>
        <p>Atualize seu perfil e o cadastro de cada paciente. As contas domiciliares são exibidas para consulta.</p>
      </div>
      {erro && <div className="perfil-mensagem erro" role="alert">{erro}</div>}

      {carregando ? <p className="perfil-estado" role="status">Carregando perfil…</p> : dados && <>
        <section className="perfil-secao">
          <h2><Icone nome="person"/> Meus dados</h2>
          <FormularioFisioterapeuta
            key={JSON.stringify(dados.fisioterapeuta)}
            fisioterapeuta={dados.fisioterapeuta}
            salvando={salvando === 'fisioterapeuta'} ocupado={ocupado}
            aoSalvar={formulario => salvar('fisioterapeuta', '/api/perfil/fisioterapeuta', {method:'PATCH', body:formulario})}
          />
          <Aviso retorno={retorno} alvo="fisioterapeuta"/>
          <TrocaEmail token={sessao.token} aoConfirmar={aoTrocarEmail}/>
        </section>

        <section className="perfil-secao">
          <h2><Icone nome="group"/> Pacientes ({dados.pacientes.length})</h2>
          {dados.pacientes.length ? dados.pacientes.map(paciente => {
            const familiares = dados.familiares.filter(familiar =>
              familiar.pacientes.some(vinculo => Number(vinculo.id) === Number(paciente.id))
            );
            return <details className="perfil-registro" key={paciente.id}>
              <summary>{paciente.nome}<span>{paciente.status} · cadastro #{paciente.id}</span></summary>
              <FormularioPaciente
                key={paciente.revisao}
                paciente={paciente}
                salvando={salvando === paciente.id}
                ocupado={ocupado}
                aoSalvar={(formulario, situacao) => salvar(paciente.id, '/api/perfil/pacientes/' + paciente.id + (situacao ? '/situacao' : ''), opcoesPaciente(paciente, formulario))}
              />
              <Aviso retorno={retorno} alvo={paciente.id}/>
              {[['Contas de acesso do paciente', paciente.contasDomiciliares], ['Familiares vinculados', familiares]].map(([titulo, contas]) =>
                contas.length > 0 && <div className="perfil-familiares" key={titulo}>
                  <h3>{titulo}</h3>
                  {contas.map(conta => <p key={conta.id} className="perfil-nota">{conta.nome} · {conta.email}</p>)}
                </div>
              )}
              <Link className="perfil-voltar" to={'/acompanhamento-clinico?paciente_id=' + paciente.id}>Consultar vínculos e acessos</Link>
            </details>;
          }) : <p className="perfil-vazio">Não há pacientes vinculados a este perfil.</p>}
        </section>

        {dados.familiares.length > 0 && <p className="perfil-nota-geral">
          Uma conta pode acompanhar vários pacientes. No acompanhamento clínico, gerencie convites, recuperação de senha e revogação por paciente.
        </p>}
      </>}
    </main>
  </div>;
}
