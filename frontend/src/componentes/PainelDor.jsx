import './livro-frequencia.css';
function dataBR(v){return v?.split('-').reverse().join('/')||'—';}
export default function PainelDor({checkins=[]}){
  const registros=checkins.filter(c=>c.nivel_dor!=null&&Number.isInteger(Number(c.nivel_dor))&&Number(c.nivel_dor)>=0&&Number(c.nivel_dor)<=10).slice(0,10);
  const ultimo=registros[0];
  return <section className="lf-painel lf-dor" aria-label="Dor informada nos check-ins">
    <h2>Dor informada nos check-ins</h2>
    {!ultimo?<p>Nenhum nível de dor informado até o momento.</p>:<>
      <div className="lf-dor-atual"><div><small>Último valor registrado</small><strong>{ultimo.nivel_dor}<span>/10</span></strong></div><div><b>{dataBR(ultimo.data_registro)}</b><p>{ultimo.rotina_titulo}</p></div></div>
      <p>Escala informada de 0 a 10. O último relato não representa necessariamente a dor atual.</p>
      <details><summary>Últimos {registros.length} registro(s)</summary><div className="lf-dor-lista">{registros.map(c=><div key={c.id} className="lf-dor-linha"><span>{dataBR(c.data_registro)} · {c.rotina_titulo}</span><div className="lf-dor-trilha" aria-hidden="true"><i style={{width:`${Number(c.nivel_dor)*10}%`}}/></div><b>{c.nivel_dor}/10</b></div>)}</div></details>
    </>}
  </section>;
}
