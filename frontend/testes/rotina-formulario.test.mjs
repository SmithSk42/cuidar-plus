import test from 'node:test';
import assert from 'node:assert/strict';
import {DIAS,estadoInicial,exercicioInicial,medicamentoInicial,carregarEdicao,validarRotina,montarPayload,exercicioAdicionado,atualizarVersaoNoRascunho} from '../src/componentes/rotinaFormulario.mjs';
const form=()=>({...estadoInicial(),titulo:'Teste',data_inicio:'2026-11-30',itens:[{...exercicioInicial(1),series:1,repeticoes:10}]});
const med=()=>({...medicamentoInicial(2),prescritor_nome:'Profissional de teste',dose_informada:'Dose teste',via_administracao:'Via teste',frequencia_texto:'Frequência teste',orientacao_prescrita:'Orientação teste',horarios:['08:00','18:00'],dias_por_horario:[[...DIAS],['Seg','Qua','Sex']]});
test('rotina de exercício válida',()=>assert.equal(validarRotina(form(),1,false),null));
test('paciente obrigatório',()=>assert.match(validarRotina(form(),'',false).mensagem,/paciente/));
test('data inválida e fim anterior',()=>{assert.ok(validarRotina({...form(),data_inicio:'2026-02-30'},1,false));assert.ok(validarRotina({...form(),data_fim:'2026-11-29'},1,false));});
test('séries inválidas e duração fora do limite direcionam para exercício',()=>{const f=form();f.itens[0].series='';assert.equal(validarRotina(f,1,false).campo,'series');f.itens[0].series=3;f.itens[0].duracao_segundos=86401;assert.equal(validarRotina(f,1,false).campo,'duracao_segundos');});
test('medicamento incompleto direciona para aba e campo corretos',()=>{const f={...form(),medicamentos:[medicamentoInicial(2)]};assert.deepEqual(validarRotina(f,1,false),{mensagem:'Medicamento 1: confira o campo nome do prescritor.',secao:'medicamentos',id:2,campo:'prescritor_nome'});});
test('horário em branco ou repetido é rejeitado',()=>{const m=med(),f={...form(),medicamentos:[m]};m.horarios[0]='';assert.match(validarRotina(f,1,true).mensagem,/horários/);m.horarios[0]='18:00';assert.match(validarRotina(f,1,true).mensagem,/repita/);});
test('medicamentos requerem confirmação mesmo com exercícios válidos',()=>{const f={...form(),medicamentos:[med()]};assert.match(validarRotina(f,1,false).mensagem,/Confirme/);assert.equal(validarRotina(f,1,true),null);});
test('medicamento sem exercícios também pode compor a rotina',()=>assert.equal(validarRotina({...form(),itens:[],medicamentos:[med()]},1,true),null));
test('payload mantém horários, dias, revisão e ordem dos exercícios',()=>{const f={...form(),itens:[exercicioInicial(9),exercicioInicial(1)],medicamentos:[med()]};const p=montarPayload(f,'2',true,{revisao:5});assert.deepEqual(p.itens.map(i=>i.exercicio_id),[9,1]);assert.deepEqual(p.medicamentos[0].dias_por_horario[1],['Seg','Qua','Sex']);assert.equal(p.paciente_id,2);assert.equal(p.revisao,5);assert.equal(p.data_fim,null);});
test('edição preserva dados e horários da prescrição anterior',()=>{const m=med();const f=carregarEdicao({titulo:'Teste',data_inicio:'2026-11-30',exercicios:[{exercicio_id:1,series:3,repeticoes:10,dias_semana:'Seg,Sex',duracao_minutos:5}],medicamentos:[{...m,horarios:[{horario:'08:00:00',dias_semana:null},{horario:'18:00',dias_semana:'Seg,Qua,Sex'}]}]});assert.deepEqual(f.medicamentos[0].horarios,m.horarios);assert.deepEqual(f.medicamentos[0].dias_por_horario,m.dias_por_horario);assert.equal(f.itens[0].series,3);assert.deepEqual(f.itens[0].dias_semana,['Seg','Sex']);assert.equal(validarRotina(f,1,true),null);});

test('exercício por tempo sem séries ou repetições é válido; vazio não é',()=>{const f=form();Object.assign(f.itens[0],{series:null,repeticoes:null,duracao_segundos:30});assert.equal(validarRotina(f,1,false),null);assert.equal(montarPayload(f,1,false).itens[0].duracao_segundos,30);f.itens[0].duracao_segundos=null;assert.equal(validarRotina(f,1,false).campo,'repeticoes');});
test('edição recupera segundos de dados anteriores e preserva parâmetros opcionais',()=>{const f=carregarEdicao({titulo:'Teste',data_inicio:'2026-11-30',exercicios:[{exercicio_id:1,series:null,repeticoes:null,duracao_minutos:2}]});assert.equal(f.itens[0].duracao_segundos,120);assert.equal(f.itens[0].series,null);assert.equal(f.itens[0].repeticoes,null);assert.equal(validarRotina(f,1,false),null);});

import {formatarExercicio,formatarDuracao} from '../src/servicos/formatarExercicio.mjs';
test('exibição não mostra null e converte segundos em minutos e segundos',()=>{
 assert.equal(formatarExercicio({series:null,repeticoes:null,duracao_segundos:30}),'Duração: 30 s');
 assert.equal(formatarDuracao(95),'1 min 35 s');
 assert.equal(formatarExercicio({series:2,repeticoes:8,duracao_minutos:1}),'2 séries · 8 repetições · Duração: 1 min');
});

test('novo exercício exige parâmetros escolhidos pelo profissional, sem valores pré-preenchidos',()=>{const f=form();f.itens=[exercicioInicial(1)];assert.equal(f.itens[0].series,null);assert.equal(f.itens[0].repeticoes,null);assert.equal(validarRotina(f,1,false).campo,'repeticoes');});

const catalogoVersoes=[{id:1,nome:'Original'},{id:8,exercicio_origem_id:1,nome:'Revisado'},{id:9,exercicio_origem_id:1,nome:'Revisado novamente'},{id:2,nome:'Outro'}];
test('editar exercício selecionado no rascunho preserva todos os parâmetros e a ordem',()=>{
 const f=form();f.itens=[{...f.itens[0],duracao_segundos:45,observacoes:'Teste',dias_semana:['Seg','Sex']},exercicioInicial(2)];
 const atualizados=atualizarVersaoNoRascunho(f.itens,catalogoVersoes[0],catalogoVersoes[1],catalogoVersoes);
 assert.deepEqual(atualizados,[{...f.itens[0],exercicio_id:8},f.itens[1]]);
 assert.equal(f.itens[0].exercicio_id,1);
 assert.equal(montarPayload({...f,itens:atualizados},1,false).itens[0].exercicio_id,8);
 assert.equal(exercicioAdicionado(atualizados,8,catalogoVersoes),true);
 assert.equal(exercicioAdicionado(atualizados,9,catalogoVersoes),true);
 assert.equal(exercicioAdicionado(atualizados,100,catalogoVersoes),false);
});
test('edição repetida e personalização usam a mesma origem, sem confundir exercícios distintos',()=>{
 const itens=[exercicioInicial(8),exercicioInicial(2)];
 assert.deepEqual(atualizarVersaoNoRascunho(itens,catalogoVersoes[1],catalogoVersoes[2],catalogoVersoes),[exercicioInicial(9),exercicioInicial(2)]);
 assert.deepEqual(atualizarVersaoNoRascunho([exercicioInicial(2)],catalogoVersoes[1],catalogoVersoes[2],catalogoVersoes),[exercicioInicial(2)]);
});
test('itens já prescritos não são trocados automaticamente pela edição do catálogo',()=>{
 const f=form();const itens=[...f.itens,exercicioInicial(2)];
 assert.deepEqual(atualizarVersaoNoRascunho(itens,catalogoVersoes[0],catalogoVersoes[1],catalogoVersoes,[{exercicio_id:1}]),itens);
 assert.equal(exercicioAdicionado(itens,8,catalogoVersoes.slice(1)),true);
});
test('validação do frontend rejeita versões da mesma origem sem alterar o payload',()=>{
 const f=form();f.itens.push({...exercicioInicial(8),duracao_segundos:30});
 assert.match(validarRotina(f,1,false,catalogoVersoes).mensagem,/duplicados/);
 assert.equal(montarPayload(f,1,false).itens[1].exercicio_id,8);
});
