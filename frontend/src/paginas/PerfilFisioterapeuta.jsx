import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icone from '../componentes/IconeDashboard.jsx';
import { apiRequest } from '../servicos/api.js';
import { mascararCrefito } from '../utilitarios/crefito.js';
import './perfil.css';

const camposPaciente = {
  nome: '',
  data_nascimento: '',
  nome_preferido: '',
  medico_acompanhante: '',
  objetivo_geral: '',
  email: '',
  telefone: '',
  patologia_principal: '',
  nome_familiar: '',
  telefone_familiar: '',
  status: 'Ativo',
  observacoes_cadastro: ''
};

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

function FormularioFisioterapeuta({ fisioterapeuta, aoSalvar, salvando }) {
  const [formulario, definirFormulario] = useState(fisioterapeuta);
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
    aoSalvar({
      nome: formulario.nome,
      email: formulario.email,
      crefito: formulario.crefito
    });
  }}>
    <div className="perfil-grade">
      <Campo label="Nome completo" value={formulario.nome} onChange={alterar('nome')} required maxLength={100}/>
      <Campo label="E-mail de acesso" value={formulario.email} onChange={alterar('email')} type="email" required maxLength={150}/>
      <Campo label="CREFITO" value={formulario.crefito} onChangeEvento={alterarCrefito} required maxLength={22} pattern="CREFITO-[1-9][0-9]?/[1-9][0-9]{0,8}-F" title="Use o formato CREFITO-região/número-F, por exemplo CREFITO-7/123456-F." description="Digite região/número; o prefixo CREFITO- e o sufixo -F são aplicados automaticamente."/>
    </div>
    <button className="perfil-botao" type="submit" disabled={salvando}>
      {salvando ? 'Salvando…' : 'Salvar meus dados'}
    </button>
  </form>;
}

function FormularioPaciente({ paciente, aoSalvar, salvando }) {
  const [formulario, definirFormulario] = useState({ ...camposPaciente, ...paciente });
  const alterar = campo => valor => definirFormulario(atual => ({ ...atual, [campo]: valor }));

  return <form className="perfil-formulario" onSubmit={evento => {
    evento.preventDefault();
    aoSalvar(formulario);
  }}>
    <div className="perfil-grade">
      <Campo label="Nome completo" value={formulario.nome} onChange={alterar('nome')} required maxLength={100}/>
      <Campo label="Data de nascimento" value={formulario.data_nascimento} onChange={alterar('data_nascimento')} type="date" required/>
      <Campo label="Nome preferido" value={formulario.nome_preferido} onChange={alterar('nome_preferido')} maxLength={100}/>
      <Campo label="Médico acompanhante" value={formulario.medico_acompanhante} onChange={alterar('medico_acompanhante')} maxLength={150}/>
      <Campo label="E-mail" value={formulario.email} onChange={alterar('email')} type="email" maxLength={150}/>
      <Campo label="Telefone" value={formulario.telefone} onChange={alterar('telefone')} type="tel" maxLength={20}/>
      <Campo label="Patologia principal" value={formulario.patologia_principal} onChange={alterar('patologia_principal')} required maxLength={100}/>
      <Campo label="Contato familiar de emergência" value={formulario.nome_familiar} onChange={alterar('nome_familiar')} maxLength={100}/>
      <Campo label="Telefone do contato de emergência" value={formulario.telefone_familiar} onChange={alterar('telefone_familiar')} type="tel" maxLength={20}/>
      <label className="perfil-campo">Situação do cadastro
        <select value={formulario.status} onChange={evento => alterar('status')(evento.target.value)}>
          <option value="Ativo">Ativo</option>
          <option value="Inativo">Inativo</option>
          <option value="Alta">Alta</option>
        </select>
      </label>
      <AreaTexto label="Objetivo geral" value={formulario.objetivo_geral} onChange={alterar('objetivo_geral')} maxLength={500}/>
      <AreaTexto label="Observações do cadastro" value={formulario.observacoes_cadastro} onChange={alterar('observacoes_cadastro')} maxLength={500}/>
    </div>
    <button className="perfil-botao" type="submit" disabled={salvando}>
      {salvando ? 'Salvando…' : 'Salvar cadastro do paciente'}
    </button>
  </form>;
}

function FormularioContaDomiciliar({ conta, aoSalvar, salvando, descricao }) {
  const [formulario, definirFormulario] = useState(conta);
  const alterar = campo => valor => definirFormulario(atual => ({ ...atual, [campo]: valor }));

  return <form className="perfil-formulario" onSubmit={evento => {
    evento.preventDefault();
    aoSalvar({ nome: formulario.nome, email: formulario.email });
  }}>
    <div className="perfil-grade">
      <Campo label="Nome completo" value={formulario.nome} onChange={alterar('nome')} required maxLength={100}/>
      <Campo label="E-mail de acesso" value={formulario.email} onChange={alterar('email')} type="email" required maxLength={150}/>
    </div>
    <p className="perfil-nota">{descricao}</p>
    <button className="perfil-botao" type="submit" disabled={salvando}>
      {salvando ? 'Salvando…' : 'Salvar dados de acesso'}
    </button>
  </form>;
}

export default function PerfilFisioterapeuta({ sessao, aoAtualizarUsuario }) {
  const [dados, definirDados] = useState(null);
  const [carregando, definirCarregando] = useState(true);
  const [salvando, definirSalvando] = useState('');
  const [erro, definirErro] = useState('');
  const [mensagem, definirMensagem] = useState('');

  useEffect(() => {
    let ativo = true;
    apiRequest('/api/perfil/fisioterapeuta', { token: sessao.token })
      .then(resposta => {
        if (!ativo) return;
        definirDados(resposta);
        aoAtualizarUsuario?.(resposta.fisioterapeuta);
      })
      .catch(falha => {
        if (ativo) definirErro(falha.message);
      })
      .finally(() => {
        if (ativo) definirCarregando(false);
      });
    return () => { ativo = false; };
  }, [sessao.token, aoAtualizarUsuario]);

  async function salvar(chave, caminho, formulario, mensagemSucesso) {
    definirSalvando(chave);
    definirErro('');
    definirMensagem('');
    try {
      await apiRequest(caminho, { method: 'PATCH', token: sessao.token, body: formulario });
      const resposta = await apiRequest('/api/perfil/fisioterapeuta', { token: sessao.token });
      definirDados(resposta);
      aoAtualizarUsuario?.(resposta.fisioterapeuta);
      definirMensagem(mensagemSucesso);
    } catch (falha) {
      definirErro(falha.message);
    } finally {
      definirSalvando('');
    }
  }

  return <div className="perfil-profissional">
    <header className="perfil-cabecalho">
      <Link to="/dashboard" className="perfil-voltar"><Icone nome="arrow_forward"/> Voltar ao painel</Link>
      <span className="perfil-marca"><Icone nome="person"/> Meu perfil</span>
    </header>
    <main className="perfil-conteudo">
      <div className="perfil-titulo">
        <span className="perfil-eyebrow">CONTA PROFISSIONAL</span>
        <h1>Perfil e cadastros vinculados</h1>
        <p>Atualize suas informações e os dados de pacientes e familiares sob seu acompanhamento.</p>
      </div>
      {erro && <div className="perfil-mensagem erro" role="alert">{erro}</div>}
      {mensagem && <div className="perfil-mensagem sucesso" role="status">{mensagem}</div>}
      {carregando ? <p className="perfil-estado" role="status">Carregando perfil…</p> : dados && <>
        <section className="perfil-secao">
          <h2><Icone nome="person"/> Meus dados</h2>
          <FormularioFisioterapeuta
            key={JSON.stringify(dados.fisioterapeuta)}
            fisioterapeuta={dados.fisioterapeuta}
            salvando={salvando === 'fisioterapeuta'}
            aoSalvar={formulario => salvar('fisioterapeuta', '/api/perfil/fisioterapeuta', formulario, 'Seus dados foram atualizados.')}
          />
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
                key={JSON.stringify(paciente)}
                paciente={paciente}
                salvando={salvando === `paciente-${paciente.id}`}
                aoSalvar={formulario => salvar(`paciente-${paciente.id}`, `/api/perfil/pacientes/${paciente.id}`, formulario, `Cadastro de ${paciente.nome} atualizado.`)}
              />
              {paciente.contasDomiciliares.length > 0 && <div className="perfil-familiares">
                <h3>Contas de acesso do paciente</h3>
                {paciente.contasDomiciliares.map(conta => <details className="perfil-registro perfil-registro-secundario" key={conta.id}>
                  <summary>{conta.nome}<span>{conta.email}</span></summary>
                  <FormularioContaDomiciliar
                    key={JSON.stringify(conta)}
                    conta={conta}
                    descricao="O nome e e-mail são usados para entrar no portal. A alteração encerra as sessões anteriores e exige novo login."
                    salvando={salvando === `conta-${conta.id}`}
                    aoSalvar={formulario => salvar(`conta-${conta.id}`, `/api/perfil/pacientes/${paciente.id}/contas/${conta.id}`, formulario, `Conta de acesso de ${conta.nome} atualizada.`)}
                  />
                </details>)}
              </div>}
              {familiares.length > 0 && <div className="perfil-familiares">
                <h3>Familiares vinculados</h3>
                {familiares.map(familiar => <details className="perfil-registro perfil-registro-secundario" key={familiar.id}>
                  <summary>{familiar.nome}<span>{familiar.email}</span></summary>
                  <FormularioContaDomiciliar
                    key={JSON.stringify(familiar)}
                    conta={familiar}
                    descricao="O e-mail é usado para login e recuperação. Confirme com o familiar que o novo endereço está correto e acessível; o sistema não valida o acesso à caixa postal."
                    salvando={salvando === `familiar-${familiar.id}`}
                    aoSalvar={formulario => salvar(`familiar-${familiar.id}`, `/api/perfil/familiares/${familiar.id}`, formulario, `Cadastro de ${familiar.nome} atualizado.`)}
                  />
                </details>)}
              </div>}
            </details>;
          }) : <p className="perfil-vazio">Não há pacientes vinculados a este perfil.</p>}
        </section>

        {dados.familiares.length > 0 && <p className="perfil-nota-geral">
          A alteração de nome ou e-mail de um familiar atualiza a conta individual usada nos vínculos ativos e encerra as sessões anteriores.
        </p>}
      </>}
    </main>
  </div>;
}
