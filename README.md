# Cuidar+ — atualização do MVP (17/12/2026)

React + Vite, Node.js/Express e MySQL 8.0.16 ou superior. Portal profissional e acompanhamento domiciliar.

## O que mudou

- Novo cadastro profissional por convite com CREFITO obrigatório. O campo aplica máscara no formato `CREFITO-7/123456-F` (região/número e categoria de fisioterapeuta) durante a digitação, tanto no cadastro quanto na edição do perfil. O registro é normalizado, vinculado à conta e único. É uma validação de formato, **não** comprova inscrição ativa perante o conselho. O login continua com e-mail e senha.
- O link de recuperação aparece no próprio formulário de login profissional. Novas senhas têm mínimo de 12 caracteres e máximo de 72 bytes; senhas legadas válidas continuam permitindo login. A recuperação mantém token de uso único, expiração e invalidação das sessões. O familiar que abre outro convite enquanto conectado pode aceitá-lo sem perder a sessão.
- Edição do catálogo no modal de rotina: itens compartilhados podem ser personalizados sem alterar o catálogo de outros profissionais. Cada alteração cria uma nova versão; itens já prescritos não mudam automaticamente. Para adotar a versão nova na rotina, remova o item anterior e adicione o item revisado. O banco impede sobrescrever nome, descrição e categoria de versões existentes.
- Parâmetros de exercício: séries opcionais, repetições opcionais quando há duração, duração em segundos opcional quando há repetições. Nenhum parâmetro vem pré-preenchido. O profissional escolhe repetições, duração ou ambos; o tempo pode ser explicado nas observações. A duração aparece em minutos e segundos quando aplicável. Os dados antigos em minutos continuam compatíveis.
- Livro de frequência no acompanhamento individual: consulta de até 31 dias, discriminando itens realizados, parciais, não realizados, sem registro e dias sem programação. Usa a vigência da rotina, dias da semana, interrupções, versões e resultados efetivamente enviados. Dias transcorridos passam a ser preservados ao editar a rotina, mesmo se ainda não houve check-in. **Não é livro de presença em consultas presenciais nem certificação de execução física.** O livro não reconstrói programações que já foram modificadas sem versionamento em versões anteriores do sistema.
- Dor: último nível informado no check-in, data e rotina, histórico de até dez registros, inclusive nível zero. Ausência de relato não significa ausência de dor. Não houve alteração na lógica de alertas existente.
- Portal familiar de consulta, próprio para celular: atividades de hoje, frequência de exercícios e histórico, respeitando permissões do vínculo. Não permite enviar ou corrigir registros. A conta de cuidadores compartilhada e a identificação por telefone continuam funcionando.
- Medicamentos: **nenhuma decisão funcional tomada neste MVP**. O módulo existente, campos, horários, confirmações, histórico e regras de acesso estão mantidos. Não foi incluído anexo de receita, nem alteradas as doses ou o campo frequência prescrita. Aguardar decisão do grupo.

## 1. Banco de dados

Para o ambiente local de demonstração, se você concorda em descartar os dados anteriores:

1. Pare o backend.
2. Abra `database/cuida_mais.sql` no MySQL Workbench e execute o arquivo inteiro. **Esse arquivo executa DROP DATABASE no banco cuidar_plus e inclui dados fictícios.** Nunca rode sobre dados que queira manter.
3. O arquivo `database/instalacao_limpa.sql` é uma alternativa para banco vazio, sem dados fictícios e sem DROP DATABASE. Não execute por cima de um esquema já criado.

Ambos contêm as mesmas definições de tabelas, incluindo CREFITO obrigatório na instalação nova, catálogo privado/versionado, segundos de duração e snapshots. Não execute migrações históricas depois de importar o SQL consolidado.

### Se precisar conservar o banco existente

Faça um backup integral e valide uma cópia antes. Para **o esquema imediatamente anterior a esta entrega**, execute somente `database/migracao_mvp_frequencia.sql` uma vez. Ela conserva as tabelas, associações, exercícios compartilhados, rotinas, autores e check-ins, converte minutos antigos para segundos e mantém os snapshots. Contas profissionais antigas sem CREFITO não são apagadas; em banco migrado a coluna continua nullable para preservar esses registros. Novas contas são obrigadas pela API a informar o CREFITO.

DDL MySQL faz commits implícitos. Em erro, não repita cegamente nem execute o consolidado destrutivo: confira as alterações já aplicadas ou restaure o backup. Migrações anteriores estão incluídas como histórico, não como sequência a executar no banco consolidado. Esta migração e a instalação consolidada precisam ser homologadas em MySQL real antes de uso com dados reais.

## 2. Backend (PowerShell)

Preserve seu `backend/.env` local, que não deve ser compartilhado. Se não existir, copie o modelo:

```powershell
cd backend
Copy-Item .env.example .env
```

Ajuste host, porta, usuário, senha e nome do banco, chaves JWT/convites e, se necessário, domínio público e SMTP. Não copie senhas ou chaves de outros ambientes.

```powershell
npm ci
npm run verificar:banco
npm test
npm start
```

Em outro terminal, gere o link de criação da conta profissional:

```powershell
cd backend
npm run convite:profissional
```

Ou vincule o convite a um endereço previamente escolhido:

```powershell
npm run convite:profissional -- profissional@exemplo.com
```

Use um endereço verdadeiro e acessível para recuperação por e-mail. A sintaxe do e-mail é validada, mas o sistema não confirma acesso à caixa postal no cadastro. A criação manual de conta de teste (`npm run criar:fisioterapeuta`) agora também exige `CREFITO_FISIOTERAPEUTA_INICIAL` no .env.

## 3. Frontend (outro PowerShell na raiz do projeto)

```powershell
cd frontend
npm ci
node --test
npm run dev
```

Abra http://localhost:5173/login. Portal domiciliar: http://localhost:5173/cuidado.

Para build de produção use `npm run build`. `VITE_ORIGEM_PUBLICA` é opcional, somente para a imagem de prévia de links (Open Graph); sem configuração não gera o aviso de variável não definida. Para links externos, mantenha `ORIGEM_PUBLICA_FRONTEND` no backend com a origem acessível ao destinatário. Ajuste hosts do Vite em vite.config.js ao mudar o domínio de desenvolvimento. SMTP requer credenciais e uma origem correta; nenhuma credencial acompanha esta entrega.

## 4. Contas, permissões e recuperação

- Fisioterapeuta: conta individual por convite; somente pacientes vinculados.
- Equipe de cuidadores: uma conta compartilhada por paciente configurada pelo profissional, identificação autodeclarada em cada relato por nome e telefone (não é validação por SMS); identificação pode ser corrigida/unificada/reatribuída pelo profissional com auditoria.
- Familiar: convite individual gerado com o e-mail fornecido ao profissional; define senha e consulta apenas pacientes autorizados. Um familiar pode aceitar outro convite do mesmo perfil.
- Contas individuais podem recuperar senha por e-mail cadastrado. O profissional pode iniciar recuperação assistida confirmando sua senha; para a equipe compartilhada, o acesso pode ser redefinido pelo profissional e o link privado pode ser disponibilizado em canal autorizado. O sistema não envia senhas em texto.
- Mantém JWT Bearer e controles de acesso existentes. A avaliação local não é homologação de segurança para uso real.
- O ícone de usuário abre **Meu perfil** nos três portais. Fisioterapeutas podem alterar nome, e-mail e CREFITO próprios; também podem editar os dados cadastrais e clínicos do paciente vinculado, as contas domiciliares individuais do paciente e o nome/e-mail de familiares com vínculo ativo. Essas alterações são registradas em `auditoria_acessos`.
- Pacientes, familiares e contas domiciliares compartilhadas consultam o próprio perfil, sem edição pela interface ou pela API. Para corrigir esses dados, devem solicitar a alteração ao fisioterapeuta responsável.
- Familiar já é um tipo de vínculo e usa uma conta individual criada por convite; não foi criada uma segunda conta ou perfil de familiar. Alterar nome/e-mail dessa conta atualiza a identidade usada em todos os vínculos ativos daquele familiar e invalida as sessões existentes, exigindo novo login. Alterar o status do paciente pode suspender seu acesso domiciliar.
- Rotas de perfil: `GET/PATCH /api/perfil/fisioterapeuta`, `PATCH /api/perfil/pacientes/:id`, `PATCH /api/perfil/pacientes/:id/contas/:contaId`, `PATCH /api/perfil/familiares/:id` e `GET/PATCH /api/perfil/domiciliar`. As operações de escrita são autorizadas no backend pelo vínculo ativo e pelo fisioterapeuta responsável; a rota domiciliar responde `403` para alterações.

## 5. Testes e validação

Os logs estão em `testes-resultados/` e incluem testes de backend, frontend, navegador, build e lint. A validação em Chromium usa uma API simulada com dados fictícios, não o MySQL.

Para reproduzir o teste opcional de navegador, com o Vite rodando e Playwright disponível:
```powershell
cd frontend
npm install --no-save playwright
npx playwright install chromium
node testes-navegador/mvp.cjs
```
Se já houver Chromium local, configure CHROMIUM_EXECUTAVEL com seu caminho.

### Checklist de homologação no computador do projeto

- [ ] Importar o SQL consolidado em um banco de testes MySQL 8; executar verificar:banco.
- [ ] Criar convite profissional, cadastrar CREFITO, verificar duplicidade, entrar e sair.
- [ ] Criar e personalizar um exercício; conferir outra conta profissional e uma rotina que ainda usa a versão anterior.
- [ ] Criar rotina com tempo em segundos, sem repetições; outra com repetições, e outra combinada. Conferir no portal e histórico.
- [ ] Usar conta de cuidador, identificar-se pelo telefone e enviar realizado, parcial e não realizado; observar um dia sem relato.
- [ ] Conferir frequência e dor no painel; suspender/retomar a rotina; editar uma rotina iniciada e verificar as versões.
- [ ] Convidar familiar; visualizar a frequência/relatos, verificar ausência de botões de registro; revogar vínculo e conferir bloqueio.
- [ ] Testar recuperação por SMTP com caixa postal de teste real e confirmar revogação de sessões.
- [ ] Se o banco existente precisar ser preservado, executar a migração em uma cópia e conferir registros e vínculos anteriores.

Não usar dados reais de pacientes até homologar o fluxo completo, os requisitos de segurança e as decisões do grupo sobre medicamentos.
