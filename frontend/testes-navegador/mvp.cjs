// Teste de interface Chromium com API simulada. Não acessa dados reais.
// Executar Vite em localhost:5173 e instalar playwright opcionalmente.
// CHROMIUM_EXECUTAVEL pode apontar para Chromium local.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=process.env.CUIDAR_URL||'http://127.0.0.1:5173';
const hoje=new Date().toISOString().slice(0,10);
const paciente={id:1,nome:'Paciente fictício',status:'Ativo',patologia_principal:'Demonstração',papel:'Familiar',pode_registrar:0,pode_ver_medicamentos:0,pode_ver_evolucao:1};
const ex={id:7,nome:'Exercício original',descricao:'Orientação fictícia',categoria:'Mobilidade',fisioterapeuta_id:null,ativo:1};
const item={rotina_item_id:19,exercicio_id:7,nome:ex.nome,descricao:ex.descricao,series:null,repeticoes:null,duracao_segundos:30,resultado_registrado:'Parcial',dias_semana:null};
const rotina={id:10,rotina_id:10,rotina_origem_id:10,paciente_id:1,titulo:'Rotina fictícia',versao:1,revisao:1,status:'Ativa',data_inicio:hoje,exercicios:[{...item,item_id:19,categoria:'Mobilidade'}],itens:[item],medicamentos:[],checkin_id:2,nivel_dor:0};
const prof={id:3,nome:'Profissional Teste',email:'prof@example.com',perfil:'fisioterapeuta',crefito:'CREFITO-7/123456-F'};
const familiar={id:8,nome:'Pessoa familiar',email:'familia@example.com',perfil:'domiciliar',modo:'Conta'};
const checkin={id:2,rotina_id:10,rotina_titulo:rotina.titulo,rotina:rotina.titulo,versao:1,data_registro:hoje,data:hoje,nivel_dor:0,itens:[{...item,situacao:'Parcial'}],itens_registrados:1,itens_concluidos:0,autor_id:4,autor_nome:'Cuidador Fictício'};
let editou=false,cadastro=null,salvou=null,aceitou=false;
async function executar(){
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTAVEL?{executablePath:process.env.CHROMIUM_EXECUTAVEL,args:['--no-sandbox','--disable-dev-shm-usage','--no-zygote']}:{})});
 let passou=0;
 try{
 const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'});
 const page=await context.newPage();const erros=[];page.on('pageerror',err=>erros.push(err.message));
 await page.route('**/api/**',async route=>{
  const req=route.request(),u=new URL(req.url()),c=u.pathname;let body={};try{body=req.postDataJSON()||{};}catch{}
  let dados;
  if(c==='/api/convites-profissionais/validar')dados={email:prof.email,email_vinculado:true};
  else if(c==='/api/convites-profissionais/cadastrar'){cadastro=body;dados={mensagem:'Conta criada'};}
  else if(c==='/api/login')dados={token:'token-profissional-teste',usuario:prof};
  else if(c==='/api/eu')dados={usuario:prof};
  else if(c==='/api/pacientes')dados={pacientes:[paciente]};
  else if(c==='/api/pacientes/1/convites')dados={convites:[],vinculos:[],login:url+'/cuidado'};
  else if(c.includes('/identificacoes'))dados={identificacoes:[],cuidadores:[],auditoria:[],registros:[]};
  else if(c==='/api/acompanhamento-clinico/1')dados={paciente,rotinas:[rotina],checkins:[checkin],registros_medicamentos:[],autores_medicamentos:[],alertas:[],ocorrencias:[],correcoes_checkins:[],correcoes_medicamentos:[],metas:[]};
  else if(c.endsWith('/frequencia'))dados={inicio:u.searchParams.get('inicio'),fim:u.searchParams.get('fim'),totais:{previstos:2,realizados:0,parciais:1,nao_realizados:0,sem_registro:1},dias:[{data:hoje,rotina_id:10,titulo:rotina.titulo,versao:1,previstos:1,parciais:1,realizados:0,nao_realizados:0,sem_registro:0,situacao:'Parcial',nivel_dor:0},{data:'2026-12-14',rotina_id:10,titulo:rotina.titulo,versao:1,previstos:1,parciais:0,realizados:0,nao_realizados:0,sem_registro:1,situacao:'Sem_registro'}]};
  else if(c==='/api/rotinas/exercicios')dados={exercicios:[ex]};
  else if(c==='/api/rotinas/exercicios/7'&&req.method()==='PUT'){assert.equal(body.nome,'Exercício revisado');editou=true;dados={...ex,...body,id:8,fisioterapeuta_id:3,exercicio_origem_id:7};}
  else if(c==='/api/rotinas/medicamentos')dados={medicamentos:[]};
  else if(c==='/api/rotinas'&&req.method()==='POST'){salvou=body;dados={id:11};}
  else if(c==='/api/cuidado/login')dados={token:'token-familiar-teste',usuario:familiar,vinculos:[paciente]};
  else if(c==='/api/cuidado/sessao')dados={usuario:familiar,vinculos:[paciente]};
  else if(c==='/api/cuidado/pacientes')dados={pacientes:[paciente]};
  else if(c==='/api/cuidado/meu-dia')dados={data:hoje,rotinas:[rotina]};
  else if(c==='/api/cuidado/historico')dados={checkins:[checkin],medicamentos:[],ocorrencias:[]};
  else if(c==='/api/cuidado/convite-status')dados={modo:'Conta',papel:'Familiar',status:'Pendente'};
  else if(c==='/api/cuidado/aceitar-convite'){aceitou=true;dados={mensagem:'Vinculado'};}
  else if(c==='/api/dashboard')dados={alertas:[],pacientes:[],totalPacientes:1};
  else dados={};
  await route.fulfill({json:dados});
 });
 const vis=async l=>{await l.waitFor({state:'visible',timeout:8000});};
 await page.goto(url+'/cadastro-profissional#'+'a'.repeat(64));
 await vis(page.getByLabel('Registro profissional (CREFITO)'));
 await page.getByLabel('Nome completo').fill(prof.nome);
 await page.getByLabel('Registro profissional (CREFITO)').fill(prof.crefito);
 await page.getByLabel('Senha de acesso',{exact:true}).fill('SenhaFicticia123!');
 await page.getByLabel('Confirmar senha').fill('SenhaFicticia123!');
 await page.getByRole('button',{name:'Criar conta profissional'}).click();
 await vis(page.getByRole('heading',{name:'Conta criada!'}));assert.equal(cadastro.crefito,prof.crefito);
 console.log('PASS: cadastro vinculado ao convite inclui CREFITO e confirma criação');passou++;
 await page.goto(url+'/login');await vis(page.getByText('Esqueci minha senha',{exact:true}));assert.equal(await page.getByText('Recuperação de senha em breve').count(),0);
 await page.getByLabel('E-mail Profissional').fill(prof.email);await page.getByLabel('Senha de Acesso').fill('SenhaFicticia123!');
 await page.getByRole('button',{name:'Entrar na Plataforma'}).click();await page.waitForURL('**/dashboard');
 await page.goto(url+'/acompanhamento-clinico?paciente_id=1');
 await vis(page.getByRole('heading',{name:'Livro de frequência'}));await vis(page.getByText('Último valor registrado'));await vis(page.getByText('Sem registro',{exact:true}).last());assert.match(await page.locator('.lf-dor-atual').innerText(),/0\/10/);
 console.log('PASS: login profissional, livro de frequência e dor zero não tratada como ausência');passou++;
 await page.getByRole('button',{name:/Nova rotina/i}).click();
 await vis(page.getByRole('button',{name:/Editar Exercício original/}));
 await page.getByRole('button',{name:'Adicionar Exercício original'}).click();
 await page.getByLabel('Título da rotina').fill('Rotina por tempo');
 await page.locator('[data-campo="duracao_segundos"]').fill('30');
 await page.locator('[data-campo="observacoes"]').fill('Orientação preservada');
 await page.locator('.nr-card').getByRole('button',{name:'Dom',exact:true}).click();
 await page.getByRole('button',{name:/Editar Exercício original/}).click();
 await page.locator('.nr-novo').getByLabel('Nome',{exact:true}).fill('Exercício revisado');
 await page.getByRole('button',{name:'Salvar nova versão'}).click();
 await vis(page.locator('.nr-card').getByRole('heading',{name:'Exercício revisado'}));assert.equal(editou,true);
 await vis(page.locator('.nr-catalogo-adicionado').getByText('Adicionado',{exact:true}));
 assert.equal(await page.getByRole('button',{name:'Adicionar Exercício revisado'}).count(),0);
 assert.equal(await page.locator('.nr-card').count(),1);
 assert.equal(await page.locator('[data-campo="duracao_segundos"]').inputValue(),'30');
 assert.equal(await page.locator('[data-campo="observacoes"]').inputValue(),'Orientação preservada');
 assert.equal(await page.locator('.nr-card').getByRole('button',{name:'Dom',exact:true}).getAttribute('aria-pressed'),'false');
 await page.locator('.nr-form button[type="submit"]').click();
 await page.waitForFunction(()=>!document.querySelector('.nr-form'),{},{timeout:8000});
 assert.equal(salvou.itens[0].exercicio_id,8);assert.equal(salvou.itens[0].series,null);assert.equal(salvou.itens[0].repeticoes,null);assert.equal(salvou.itens[0].duracao_segundos,30);assert.equal(salvou.itens[0].observacoes,'Orientação preservada');assert.deepEqual(salvou.itens[0].dias_semana,['Seg','Ter','Qua','Qui','Sex','Sab']);
 console.log('PASS: editar exercício já selecionado, preservar programação e salvar a nova versão sem duplicar');passou++;
 await page.setViewportSize({width:390,height:844});await page.goto(url+'/cuidado');
 await page.getByLabel('E-mail',{exact:true}).fill(familiar.email);await page.getByLabel('Senha',{exact:true}).fill('SenhaFicticia123!');
 await page.getByRole('button',{name:'Entrar na minha conta'}).click();
 await vis(page.getByRole('heading',{name:'Acompanhamento de Paciente fictício'}));await vis(page.getByRole('heading',{name:'Frequência dos exercícios'}));
 assert.equal(await page.getByRole('button',{name:/Relatar|Check-in diário|Consultar medicamentos/}).count(),0);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true);
 await page.getByRole('button',{name:'Consultar exercícios'}).click();
 await vis(page.getByText('Duração: 30 s',{exact:true}));assert.equal(await page.getByRole('button',{name:/Enviar check-in|Continuar para o check-in/}).count(),0);
 await page.getByRole('button',{name:'Voltar ao início',exact:true}).last().click();
 await page.getByRole('button',{name:'Consultar histórico'}).click();await vis(page.getByText('Registros anteriores',{exact:true}));assert.equal(await page.getByRole('button',{name:/Corrigir informação/}).count(),0);
 console.log('PASS: familiar em tela móvel, sem ações de registro e sem medicamentos não autorizados');passou++;
 await page.goto(url+'/cuidado#convite='+'b'.repeat(64));
 await vis(page.getByRole('button',{name:'Aceitar convite',exact:true}).first());await page.getByRole('button',{name:'Aceitar convite',exact:true}).first().click();
 await vis(page.getByText('Paciente vinculado com sucesso.'));assert.equal(aceitou,true);
 console.log('PASS: convite adicional em sessão familiar existente');passou++;
 assert.deepEqual(erros,[]);
 console.log(`TOTAL: ${passou} cenários Chromium aprovados, API simulada; nenhum erro JS de página.`);
 await context.close();
 }finally{await browser.close();}
}
executar().catch(e=>{console.error(e);process.exitCode=1;});
