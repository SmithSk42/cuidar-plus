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
export const exercicioInicial = id => ({exercicio_id:Number(id),series:1,repeticoes:10,duracao_minutos:null,observacoes:'',dias_semana:[...DIAS]});
export const medicamentoInicial = id => ({medicamento_id:Number(id),prescritor_nome:'',referencia_prescricao:'',dose_informada:'',via_administracao:'',frequencia_texto:'',orientacao_prescrita:'',horarios:[''],dias_semana:[...DIAS],dias_por_horario:[[...DIAS]]});
export function carregarEdicao(rotina) {
  if(!rotina)return estadoInicial();
  return {titulo:rotina.titulo,data_inicio:rotina.tem_checkins&&rotina.data_inicio<dataHoje()?dataHoje():rotina.data_inicio,data_fim:rotina.data_fim||'',
    itens:(rotina.exercicios||[]).map(e=>({...exercicioInicial(e.exercicio_id),series:Number(e.series),repeticoes:Number(e.repeticoes),duracao_minutos:e.duracao_minutos==null?null:Number(e.duracao_minutos),observacoes:e.observacoes||'',dias_semana:diasDe(e.dias_semana)})),
    medicamentos:(rotina.medicamentos||[]).map(m=>({...medicamentoInicial(m.medicamento_id),...Object.fromEntries(CAMPOS_MED.map(([c])=>[c,m[c]||''])),horarios:m.horarios?.length?m.horarios.map(h=>String(h.horario).slice(0,5)):[''],dias_por_horario:m.horarios?.length?m.horarios.map(h=>diasDe(h.dias_semana)):[[...DIAS]]}))};
}
const inteiro=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const texto=(v,max,obrigatorio=true)=>typeof v==='string'&&v.trim().length<=max&&(!obrigatorio||v.trim().length>0);
const diasValidos=v=>Array.isArray(v)&&v.length>0&&new Set(v).size===v.length&&v.every(d=>DIAS.includes(d));
const dataValida=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
export function validarRotina(form,pacienteId,confirmou){
  const erro=(mensagem,secao=null,id=null,campo=null)=>({mensagem,secao,id,campo});
  if(!Number.isSafeInteger(Number(pacienteId))||Number(pacienteId)<=0)return erro('Selecione o paciente.');
  if(!texto(form.titulo,100))return erro('Informe o título da rotina (até 100 caracteres).');
  if(!dataValida(form.data_inicio)||form.data_fim&&(!dataValida(form.data_fim)||form.data_fim<form.data_inicio))return erro('Confira as datas: o fim não pode ser anterior ao início.');
  if(!form.itens.length&&!form.medicamentos.length)return erro('Adicione pelo menos um exercício ou medicamento.');
  if(form.itens.length>30||form.medicamentos.length>20)return erro('Limite de 30 exercícios e 20 medicamentos por rotina.');
  if(new Set(form.itens.map(i=>i.exercicio_id)).size!==form.itens.length||new Set(form.medicamentos.map(m=>m.medicamento_id)).size!==form.medicamentos.length)return erro('Há itens duplicados na rotina.');
  for(const [k,i] of form.itens.entries()){
    const e=(msg,campo)=>erro(`Exercício ${k+1}: ${msg}`,'exercicios',i.exercicio_id,campo);
    if(!inteiro(i.series,1,50))return e('informe de 1 a 50 séries.','series');
    if(!inteiro(i.repeticoes,1,1000))return e('informe de 1 a 1000 repetições.','repeticoes');
    if(i.duracao_minutos!=null&&!inteiro(i.duracao_minutos,1,1440))return e('informe uma duração entre 1 e 1440 minutos.','duracao_minutos');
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
