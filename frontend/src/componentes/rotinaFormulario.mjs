// Contrato do formulário com POST/PUT /api/rotinas. Valida as duas abas, mesmo ocultas.
export const DIAS = ['Seg','Ter','Qua','Qui','Sex','Sab','Dom'];
export const CATEGORIAS = [['Alongamento','Alongamento'],['Fortalecimento','Fortalecimento'],['Mobilidade','Mobilidade'],['Respiratorio','Respiratório'],['Outros','Outros']];
export const CAMPOS_MED = [
  ['prescritor_nome','Nome do prescritor',150,true],
  ['referencia_prescricao','Referência da prescrição (opcional)',200,false],
  ['dose_informada','Dose informada',100,true],
  ['via_administracao','Via de administração',80,true],
  ['frequencia_texto','Frequência prescrita',120,true],
  ['orientacao_prescrita','Orientações da prescrição',500,true],
];
export const dataHoje = () => {const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
export const diasDe = v => v==null||v==='' ? [...DIAS] : DIAS.filter(d=>(Array.isArray(v)?v:String(v).split(',')).includes(d));
export const estadoInicial = () => ({titulo:'',data_inicio:dataHoje(),data_fim:'',itens:[],medicamentos:[]});
export const exercicioInicial = id => ({exercicio_id:Number(id),series:null,repeticoes:null,duracao_segundos:null,observacoes:'',dias_semana:[...DIAS]});
// Versões de um exercício têm IDs diferentes, mas compartilham a mesma origem.
export function origemExercicio(id,catalogo=[]){
  const item=catalogo.find(e=>Number(e.id)===Number(id));
  return Number(item?.exercicio_origem_id||id);
}
export function exercicioAdicionado(itens,id,catalogo=[]){
  const origem=origemExercicio(id,catalogo);
  return itens.some(i=>origemExercicio(i.exercicio_id,catalogo)===origem);
}
export function atualizarVersaoNoRascunho(itens,anterior,novo,catalogo=[],prescritos=[]){
  const origem=origemExercicio(anterior.id,[anterior,...catalogo]);
  // Itens que vieram de uma rotina salva permanecem na versão prescrita.
  const preservados=new Set(prescritos.map(i=>Number(i.exercicio_id)));
  return itens.map(i=>!preservados.has(Number(i.exercicio_id))&&origemExercicio(i.exercicio_id,catalogo)===origem
    ? {...i,exercicio_id:Number(novo.id)} : i);
}
export const medicamentoInicial = id => ({medicamento_id:Number(id),prescritor_nome:'',referencia_prescricao:'',dose_informada:'',via_administracao:'',frequencia_texto:'',orientacao_prescrita:'',horarios:[''],dias_semana:[...DIAS],dias_por_horario:[[...DIAS]]});
export function carregarEdicao(rotina) {
  if(!rotina)return estadoInicial();
  return {titulo:rotina.titulo,data_inicio:(rotina.exige_nova_versao||rotina.tem_checkins)&&rotina.data_inicio<dataHoje()?dataHoje():rotina.data_inicio,data_fim:rotina.data_fim||'',
    itens:(rotina.exercicios||[]).map(e=>({...exercicioInicial(e.exercicio_id),series:e.series==null?null:Number(e.series),repeticoes:e.repeticoes==null?null:Number(e.repeticoes),duracao_segundos:e.duracao_segundos==null?(e.duracao_minutos==null?null:Number(e.duracao_minutos)*60):Number(e.duracao_segundos),observacoes:e.observacoes||'',dias_semana:diasDe(e.dias_semana)})),
    medicamentos:(rotina.medicamentos||[]).map(m=>({...medicamentoInicial(m.medicamento_id),...Object.fromEntries(CAMPOS_MED.map(([c])=>[c,m[c]||''])),horarios:m.horarios?.length?m.horarios.map(h=>String(h.horario).slice(0,5)):[''],dias_por_horario:m.horarios?.length?m.horarios.map(h=>diasDe(h.dias_semana)):[[...DIAS]]}))};
}
const inteiro=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const texto=(v,max,obrigatorio=true)=>typeof v==='string'&&v.trim().length<=max&&(!obrigatorio||v.trim().length>0);
const diasValidos=v=>Array.isArray(v)&&v.length>0&&new Set(v).size===v.length&&v.every(d=>DIAS.includes(d));
const dataValida=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
export function validarRotina(form,pacienteId,confirmou,catalogo=[]){
  const erro=(mensagem,secao=null,id=null,campo=null)=>({mensagem,secao,id,campo});
  if(!Number.isSafeInteger(Number(pacienteId))||Number(pacienteId)<=0)return erro('Selecione o paciente.');
  if(!texto(form.titulo,100))return erro('Informe o título da rotina (até 100 caracteres).');
  if(!dataValida(form.data_inicio)||form.data_fim&&(!dataValida(form.data_fim)||form.data_fim<form.data_inicio))return erro('Confira as datas: o fim não pode ser anterior ao início.');
  if(!form.itens.length&&!form.medicamentos.length)return erro('Adicione pelo menos um exercício ou medicamento.');
  if(form.itens.length>30||form.medicamentos.length>20)return erro('Limite de 30 exercícios e 20 medicamentos por rotina.');
  if(new Set(form.itens.map(i=>origemExercicio(i.exercicio_id,catalogo))).size!==form.itens.length||new Set(form.medicamentos.map(m=>m.medicamento_id)).size!==form.medicamentos.length)return erro('Há itens duplicados na rotina.');
  for(const [k,i] of form.itens.entries()){
    const e=(msg,campo)=>erro(`Exercício ${k+1}: ${msg}`,'exercicios',i.exercicio_id,campo);
    if(i.series!=null&&!inteiro(i.series,1,50))return e('informe de 1 a 50 séries.','series');
    if(i.repeticoes!=null&&!inteiro(i.repeticoes,1,1000))return e('informe de 1 a 1000 repetições.','repeticoes');
    if(i.duracao_segundos!=null&&!inteiro(i.duracao_segundos,1,86400))return e('informe uma duração entre 1 e 86400 segundos.','duracao_segundos');
    if(i.repeticoes==null&&i.duracao_segundos==null)return e('informe repetições, duração ou ambos.','repeticoes');
    if(!diasValidos(i.dias_semana))return e('selecione pelo menos um dia.');
    if(!texto(i.observacoes,150,false))return e('observações devem ter até 150 caracteres.','observacoes');
  }
  for(const [k,m] of form.medicamentos.entries()){
    const e=(msg,campo)=>erro(`Medicamento ${k+1}: ${msg}`,'medicamentos',m.medicamento_id,campo);
    for(const [c,rotulo,limite,obrigatorio] of CAMPOS_MED)if(!texto(m[c],limite,obrigatorio))return e(`confira o campo ${rotulo.toLowerCase()}.`,c);
    if(!Array.isArray(m.horarios)||!m.horarios.length||m.horarios.length>12||!m.horarios.every(h=>typeof h==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(h)))return e('informe todos os horários (até 12).');
    if(new Set(m.horarios).size!==m.horarios.length)return e('não repita horários.');
    if(!diasValidos(m.dias_semana)||m.dias_por_horario?.length!==m.horarios.length||!m.dias_por_horario.every(diasValidos))return e('selecione os dias de cada horário.');
  }
  if(form.medicamentos.length&&!confirmou)return erro('Confirme que os medicamentos reproduzem uma prescrição válida.','medicamentos');
  return null;
}
export function montarPayload(form,pacienteId,confirmou,rotina){
  return {...form,titulo:form.titulo.trim(),data_fim:form.data_fim||null,paciente_id:Number(pacienteId),confirmou_prescricao:confirmou,...(rotina?{revisao:rotina.revisao}:{}),
    itens:form.itens.map(i=>({...i,observacoes:i.observacoes.trim()})),medicamentos:form.medicamentos.map(m=>({...m,...Object.fromEntries(CAMPOS_MED.map(([c])=>[c,m[c].trim()]))}))};
}
