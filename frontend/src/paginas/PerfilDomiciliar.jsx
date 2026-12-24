import { mensagemComSuporte } from '../suporte/relato.js';
import { useEffect, useState } from 'react';
import Icone from '../componentes/IconeCuidador.jsx';
import { apiRequest } from '../servicos/api.js';

function Item({ titulo, valor }) {
  return <div className="pc-perfil-item">
    <dt>{titulo}</dt>
    <dd>{valor || 'Não informado'}</dd>
  </div>;
}

export default function PerfilDomiciliar({ token, aoVoltar }) {
  const [dados, definirDados] = useState(null);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState('');

  useEffect(() => {
    let ativo = true;
    apiRequest('/api/perfil/domiciliar', { token })
      .then(resposta => {
        if (ativo) definirDados(resposta);
      })
      .catch(falha => {
        if (ativo) definirErro(mensagemComSuporte(falha));
      })
      .finally(() => {
        if (ativo) definirCarregando(false);
      });
    return () => { ativo = false; };
  }, [token]);

  return <div className="pc-pagina pc-perfil-pagina">
    <button className="pc-voltar" type="button" onClick={aoVoltar}>
      <Icone nome="arrow_back"/> Voltar ao início
    </button>
    <div className="pc-titulo-tela">
      <span className="pc-icone-titulo"><Icone nome="person"/></span>
      <h1>Meu perfil</h1>
      <p>Consulte as informações da sua conta e os vínculos autorizados.</p>
    </div>
    {carregando && <div className="pc-estado" role="status">Carregando perfil…</div>}
    {erro && <div className="pc-erro" role="alert"><Icone nome="error"/>{erro}</div>}
    {dados && <>
      <section className="pc-card">
        <h2>Minha conta</h2>
        <dl className="pc-perfil-lista">
          <Item titulo="Nome" valor={dados.usuario.nome}/>
          <Item titulo="E-mail" valor={dados.usuario.email}/>
          <Item titulo="Tipo de acesso" valor={dados.vinculos.map(vinculo => vinculo.papel).filter((papel, indice, papeis) => papeis.indexOf(papel) === indice).join(', ')}/>
          {dados.usuario.modo === 'Dispositivo' && <Item titulo="Acesso" valor="Dispositivo compartilhado"/>}
        </dl>
        <p className="pc-perfil-aviso">
          Este perfil é somente para consulta. Para corrigir o cadastro do paciente, procure o fisioterapeuta responsável. A recuperação de senha usa o e-mail de acesso da conta.
        </p>
      </section>

      {dados.cadastrosPaciente.map(paciente => <section className="pc-card" key={paciente.id}>
        <h2>Meu cadastro de paciente</h2>
        <dl className="pc-perfil-lista">
          <Item titulo="Nome" valor={paciente.nome}/>
          <Item titulo="Data de nascimento" valor={paciente.data_nascimento}/>
          <Item titulo="Nome preferido" valor={paciente.nome_preferido}/>
          <Item titulo="E-mail" valor={paciente.email}/>
          <Item titulo="Telefone" valor={paciente.telefone}/>
          <Item titulo="Patologia principal" valor={paciente.patologia_principal}/>
          <Item titulo="Médico acompanhante" valor={paciente.medico_acompanhante}/>
          <Item titulo="Objetivo geral" valor={paciente.objetivo_geral}/>
          <Item titulo="Contato familiar" valor={paciente.nome_familiar}/>
          <Item titulo="Telefone do contato familiar" valor={paciente.telefone_familiar}/>
          <Item titulo="Observações do cadastro" valor={paciente.observacoes_cadastro}/>
        </dl>
      </section>)}

      {dados.vinculos.length > 0 && <section className="pc-card">
        <h2>Vínculos de cuidado</h2>
        <ul className="pc-perfil-vinculos">
          {dados.vinculos.map(vinculo => <li key={`${vinculo.paciente_id}-${vinculo.papel}`}>
            <span>{vinculo.paciente}</span><small>{vinculo.papel}</small>
          </li>)}
        </ul>
      </section>}
    </>}
  </div>;
}
