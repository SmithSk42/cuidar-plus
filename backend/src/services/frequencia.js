const {dataValida}=require('../utilitarios/validacao');
function periodoValido(inicio,fim){
  return dataValida(inicio)&&dataValida(fim)&&inicio<=fim&&
    (Date.parse(fim)-Date.parse(inicio))/86400000<=30;
}
// Cada linha examina um exercício por rotina/versão e dia. Prescrições sem
// check-in entram como Sem_registro, jamais como Nao_Realizado.
const consulta = `WITH RECURSIVE dias AS (
  SELECT CAST(? AS DATE) AS dia
  UNION ALL SELECT DATE_ADD(dia,INTERVAL 1 DAY) FROM dias WHERE dia<CAST(? AS DATE)
), rotinas_paciente AS (
  SELECT r.* FROM rotinas r WHERE r.paciente_id=?
), registros AS (
  SELECT c.id, c.rotina_id,c.data_registro,c.nivel_dor,ci.rotina_item_id,
    COALESCE(ci.resultado,IF(ci.concluido,'Realizado','Nao_Realizado')) AS resultado
  FROM checkins c JOIN checkins_itens ci ON ci.checkin_id=c.id
  JOIN rotinas_paciente r ON r.id=c.rotina_id
  WHERE c.data_registro BETWEEN ? AND ?
), previstos AS (
  SELECT d.dia,r.id AS rotina_id,ri.id AS item_id
  FROM dias d JOIN rotinas_paciente r ON r.data_inicio<=d.dia AND (r.data_fim IS NULL OR r.data_fim>=d.dia)
  JOIN rotinas_itens ri ON ri.rotina_id=r.id
  WHERE r.status IN ('Ativa','Substituida','Suspensa','Encerrada','Concluida')
    AND (r.dias_semana IS NULL OR FIND_IN_SET(ELT(WEEKDAY(d.dia)+1,'Seg','Ter','Qua','Qui','Sex','Sab','Dom'),r.dias_semana)>0)
    AND (ri.dias_semana IS NULL OR FIND_IN_SET(ELT(WEEKDAY(d.dia)+1,'Seg','Ter','Qua','Qui','Sex','Sab','Dom'),ri.dias_semana)>0)
    AND (NOT EXISTS(SELECT 1 FROM rotinas_interrupcoes i WHERE i.rotina_id=r.id AND DATE(i.inicio)<=d.dia AND
           (i.retomada_em IS NULL OR DATE(i.retomada_em)>d.dia))
         OR EXISTS(SELECT 1 FROM registros c WHERE c.rotina_id=r.id AND c.data_registro=d.dia))
), itens AS (
  SELECT p.dia,p.rotina_id,p.item_id,COALESCE(c.resultado,'Sem_registro') AS resultado,c.nivel_dor
  FROM previstos p LEFT JOIN registros c ON c.rotina_id=p.rotina_id AND c.data_registro=p.dia AND c.rotina_item_id=p.item_id
  UNION ALL
  SELECT c.data_registro,c.rotina_id,c.rotina_item_id,c.resultado,c.nivel_dor FROM registros c
  WHERE NOT EXISTS(SELECT 1 FROM previstos p WHERE p.rotina_id=c.rotina_id AND p.dia=c.data_registro AND p.item_id=c.rotina_item_id)
)
SELECT DATE_FORMAT(d.dia,'%Y-%m-%d') AS data,r.id AS rotina_id,r.titulo,r.versao,
  COUNT(i.item_id) AS previstos,
  SUM(CASE WHEN i.resultado='Realizado' THEN 1 ELSE 0 END) AS realizados,
  SUM(CASE WHEN i.resultado='Parcial' THEN 1 ELSE 0 END) AS parciais,
  SUM(CASE WHEN i.resultado='Nao_Realizado' THEN 1 ELSE 0 END) AS nao_realizados,
  SUM(CASE WHEN i.resultado='Sem_registro' THEN 1 ELSE 0 END) AS sem_registro,
  MAX(i.nivel_dor) AS nivel_dor
FROM dias d LEFT JOIN itens i ON i.dia=d.dia
LEFT JOIN rotinas_paciente r ON r.id=i.rotina_id
GROUP BY d.dia,r.id,r.titulo,r.versao ORDER BY d.dia DESC,r.id`;
function resumirFrequencia(linhas){
  const campos=['previstos','realizados','parciais','nao_realizados','sem_registro'];
  const totais=Object.fromEntries(campos.map(c=>[c,0]));
  const dias=linhas.map(l=>{
    const r={...l};
    for(const c of campos){r[c]=Number(l[c]||0);totais[c]+=r[c];}
    if(!r.previstos)r.situacao='Nao_programado';
    else if(r.sem_registro===r.previstos)r.situacao='Sem_registro';
    else if(r.realizados===r.previstos)r.situacao='Realizado';
    else if(r.nao_realizados===r.previstos)r.situacao='Nao_Realizado';
    else r.situacao='Parcial';
    return r;
  });
  return {dias,totais};
}
async function obterFrequencia(banco,paciente,inicio,fim){
  const [[{hoje}]]=await banco.query("SELECT DATE_FORMAT(CURDATE(),'%Y-%m-%d') AS hoje");
  if(!periodoValido(inicio,fim)||fim>hoje)return null;
  const [linhas]=await banco.execute(consulta,[inicio,fim,paciente,inicio,fim]);
  return {...resumirFrequencia(linhas),inicio,fim};
}
module.exports={periodoValido,resumirFrequencia,obterFrequencia,consulta};
