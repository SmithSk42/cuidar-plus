# Cuidar+ — Cuidado além da clínica

Sistema web de acompanhamento fisioterapêutico domiciliar, desenvolvido no Instituto Federal da Bahia (IFBA), Campus Vitória da Conquista, no curso de Bacharelado em Sistemas de Informação, durante a disciplina ACEX II.

O Cuidar+ aproxima o fisioterapeuta da rede de apoio do paciente. O profissional organiza rotinas de reabilitação, acompanha os registros domiciliares e analisa ocorrências. Familiares e cuidadores acessam as informações conforme as permissões recebidas.

**Professor orientador:** Cláudio Rodolfo Sousa de Oliveira

**Equipe:** Osmir Meira, Sérgio Emilio, Luis Felipe, Sávio Neri, Filipe Alves e Lucas Oliveira.

- [Repositório oficial](https://github.com/SmithSk42/cuidar-plus)
- [Quadro de gestão do projeto no Jira](https://ifba-team-acexii.atlassian.net/jira/software/projects/CUIDAR/list) (requer acesso autorizado ao espaço)
- A documentação de execução foi conferida sobre a versão da `main` identificada pelo commit `f3f058b`, disponibilizada em dezembro de 2026.

## Sumário

- [Funcionalidades](#funcionalidades)
- [Tecnologias e arquitetura](#tecnologias-e-arquitetura)
- [Pré-requisitos](#pré-requisitos)
- [Instalação e configuração](#instalação-e-configuração)
- [Executar o sistema](#executar-o-sistema)
- [Criar a primeira conta profissional](#criar-a-primeira-conta-profissional)
- [Roteiro de demonstração](#roteiro-de-demonstração)
- [Recuperação de senha e e-mail](#recuperação-de-senha-e-e-mail)
- [Acesso pelo celular e pela internet](#acesso-pelo-celular-e-pela-internet)
- [Testes e qualidade](#testes-e-qualidade)
- [Atualizar uma instalação existente](#atualizar-uma-instalação-existente)
- [Solução de problemas](#solução-de-problemas)
- [Segurança e limites do MVP](#segurança-e-limites-do-mvp)

## Funcionalidades

### Portal profissional

- Cadastro profissional por convite, autenticação e registro do CREFITO.
- Cadastro, edição, consulta e alteração da situação de pacientes.
- Painel de acompanhamento e consulta individual de pacientes.
- Catálogo de exercícios, personalização de parâmetros e programação semanal.
- Criação, edição e versionamento de rotinas, com preservação de registros anteriores.
- Registro de informações de prescrições de medicamentos existentes e organização dos horários prescritos.
- Livro de frequência e acompanhamento do nível de dor.
- Alertas associados a registros domiciliares, análise e encerramento de ocorrências.
- Gerenciamento dos vínculos de acesso de familiares e cuidadores.
- Identificação de cuidadores por telefone, correção de autoria e histórico de alterações.
- Recuperação assistida de senha e gerenciamento de perfil.

### Portal domiciliar

- Ativação de acesso por convite e autenticação.
- Consulta das atividades programadas e das orientações do profissional.
- Check-in com resultados realizado, parcial ou não realizado, nível de dor e observações.
- Identificação individual do autor do relato, inclusive quando cuidadores compartilham uma conta.
- Registro de ocorrências e consulta de histórico conforme permissões.
- Perfil familiar destinado à visualização das informações autorizadas.
- Interface responsiva para utilização em dispositivos móveis.

> A central de suporte técnico via WhatsApp e o rodapé de identificação da versão são uma atualização posterior preparada para integração. Esses recursos ainda não estão presentes na revisão de referência deste README.

## Tecnologias e arquitetura

| Camada | Tecnologias |
| --- | --- |
| Frontend | React, Vite, React Router e CSS/Tailwind CSS |
| Backend | Node.js, Express e API REST |
| Banco de dados | MySQL 8, acesso por mysql2 |
| Autenticação | JWT, bcryptjs e controle de acesso no servidor |
| Comunicação por e-mail | Nodemailer e SMTP |
| Testes | Node.js Test Runner, ESLint e ensaios de integração |
| Versionamento e gestão | Git, GitHub e Jira |

O projeto está organizado em um monorepositório. Durante o desenvolvimento, o navegador acessa o frontend pela porta 5173 e o Vite encaminha as requisições de API para o Express na porta 3000.

```mermaid
flowchart LR
    A[Navegador] --> B[React e Vite - 5173]
    B -->|/api| C[Express - 3000]
    C --> D[(MySQL - 3306)]
    C -->|SMTP opcional| E[Servidor de e-mail]
```

### Estrutura de diretórios

```text
cuidar-plus/
├── backend/
│   ├── scripts/             # Administração e validação do banco
│   ├── src/
│   │   ├── banco/           # Conexão e verificação do esquema
│   │   ├── intermediarios/  # Autenticação e autorização
│   │   ├── rotas/           # Endpoints da API
│   │   ├── services/        # Regras de negócio
│   │   └── utilitarios/     # Validações e funções auxiliares
│   ├── testes/              # Testes automatizados
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── public/              # Ícones e recursos públicos
│   ├── src/
│   │   ├── componentes/
│   │   ├── contextos/
│   │   ├── paginas/
│   │   └── servicos/
│   ├── testes/
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
├── database/
│   ├── instalacao_limpa.sql  # Esquema consolidado vazio
│   ├── cuida_mais.sql        # Recriação com dados fictícios
│   └── migracao_*.sql        # Migrações históricas
├── integracao/              # Ensaios de integração
├── testes-resultados/       # Registros de verificações da entrega
└── README.md
```

## Pré-requisitos

Instale os seguintes programas antes de executar o projeto.

| Programa | Requisito |
| --- | --- |
| [Node.js](https://nodejs.org/) | Versão 24 LTS recomendada, utilizada nas verificações do projeto |
| npm | Incluído na instalação do Node.js |
| [MySQL Server](https://dev.mysql.com/downloads/mysql/) | MySQL 8.0.16 ou superior da série 8 |
| [MySQL Workbench](https://dev.mysql.com/downloads/workbench/) | Opcional, facilita a importação e a administração do banco |
| [Git](https://git-scm.com/) | Necessário para clonar e versionar o repositório |
| Navegador | Chrome, Edge, Firefox ou equivalente |

O sistema não exige Docker, Cloudflare Tunnel ou configuração de SMTP para realizar a demonstração local básica. O SMTP é necessário para testar o envio real dos e-mails.

Confira a instalação pelo terminal.

```powershell
node --version
npm --version
git --version
```

Mantenha o serviço do MySQL Server em execução. O Workbench é uma ferramenta cliente e não substitui o servidor MySQL.

## Instalação e configuração

### 1. Obter o código-fonte

Em um terminal, escolha uma pasta para armazenar o projeto.

```bash
git clone https://github.com/SmithSk42/cuidar-plus.git
cd cuidar-plus
```

Caso o projeto tenha sido baixado em ZIP, extraia o arquivo e abra um terminal na pasta que contém `backend`, `frontend` e `database`.

### 2. Preparar o banco de dados

Para uma instalação nova, recomendamos criar o banco vazio por meio de `database/instalacao_limpa.sql`.

Pelo MySQL Workbench:

1. Abra uma conexão com o servidor MySQL local.
2. Acesse **File > Open SQL Script**.
3. Selecione o arquivo `database/instalacao_limpa.sql`.
4. Execute o script completo.
5. Atualize a lista de esquemas (Schemas).
6. Confirme a criação de `cuidar_plus`.

Para instalar pelo cliente de linha de comando, partindo da raiz do projeto, entre no MySQL com seu usuário administrador.

```bash
mysql -u root -p
```

No prompt do MySQL, execute:

```sql
SOURCE database/instalacao_limpa.sql;
USE cuidar_plus;
SHOW TABLES;
EXIT;
```

Se o arquivo não for encontrado, utilize o caminho absoluto do SQL, preferencialmente com barras `/`.

> **Atenção:** use `instalacao_limpa.sql` apenas em uma base nova e vazia. O arquivo `cuida_mais.sql` executa `DROP DATABASE` e recria o esquema com dados fictícios. Ele elimina as contas, pacientes e registros anteriores. Use-o somente para recriar deliberadamente uma base descartável de demonstração. As migrações já estão incorporadas ao esquema consolidado e não devem ser executadas novamente sobre uma instalação nova.

A instalação limpa não inclui pacientes, contas profissionais nem catálogo de demonstração. Após criar sua conta profissional, cadastre os pacientes e exercícios necessários.

### 3. Criar os arquivos de ambiente

Os arquivos `.env` devem permanecer locais. Use os exemplos fornecidos no projeto.

No Windows (PowerShell), na raiz do projeto:

```powershell
if (-not (Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
if (-not (Test-Path frontend/.env)) { Copy-Item frontend/.env.example frontend/.env }
```

No Linux ou macOS:

```bash
[ -f backend/.env ] || cp backend/.env.example backend/.env
[ -f frontend/.env ] || cp frontend/.env.example frontend/.env
```

### 4. Gerar as chaves de segurança

Execute o comando abaixo **duas vezes** para obter dois valores aleatórios diferentes.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Guarde o primeiro valor em `SEGREDO_JWT` e o segundo em `SEGREDO_CONVITES`. Não divulgue as chaves nem envie os arquivos `.env` ao GitHub. Em uma instalação existente, preserve as chaves utilizadas anteriormente.

### 5. Configurar o backend

Edite `backend/.env` com os dados do seu servidor MySQL e os valores gerados na etapa anterior.

```dotenv
PORTA=3000
ORIGEM_FRONTEND=http://localhost:5173
ORIGEM_PUBLICA_FRONTEND=http://localhost:5173

BANCO_HOST=localhost
BANCO_PORTA=3306
BANCO_USUARIO=root
BANCO_SENHA=
BANCO_NOME=cuidar_plus

SEGREDO_JWT=
SEGREDO_CONVITES=

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM=
```

**Preencha `BANCO_SENHA` com sua senha do MySQL e os dois campos de segredo antes de iniciar o backend.** Se estiver utilizando outro usuário, ajuste `BANCO_USUARIO`. O exemplo utiliza o usuário local root para simplificar a instalação de demonstração; para uma implantação real, utilize uma conta de banco dedicada, com permissões restritas.

| Variável | Finalidade |
| --- | --- |
| `PORTA` | Porta da API, padrão 3000 |
| `ORIGEM_FRONTEND` | Origem autorizada do frontend |
| `ORIGEM_PUBLICA_FRONTEND` | Endereço base para links de convite e recuperação |
| `BANCO_HOST`, `BANCO_PORTA` | Endereço e porta do servidor MySQL |
| `BANCO_USUARIO`, `BANCO_SENHA` | Credenciais locais de acesso ao MySQL |
| `BANCO_NOME` | Nome do esquema criado pelo SQL |
| `SEGREDO_JWT` | Chave de assinatura dos tokens de sessão, com no mínimo 32 caracteres |
| `SEGREDO_CONVITES` | Chave utilizada na proteção de convites recuperáveis |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | Configuração do transporte de e-mail |
| `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Conta SMTP, credencial e remetente autorizado |

Use valores entre aspas no `.env` se a senha contiver caracteres que precisam ser preservados, como `#`. A senha do MySQL é distinta da senha de acesso de um fisioterapeuta.

### 6. Configurar o frontend

Para execução local, as opções padrão são suficientes. As requisições usam caminhos relativos `/api`, e o proxy configurado em `frontend/vite.config.js` encaminha para `http://127.0.0.1:3000`.

A variável opcional `VITE_ORIGEM_PUBLICA` indica a origem pública utilizada para a imagem de compartilhamento dos links. Ela pode ser deixada em branco durante testes locais.

> Variáveis com prefixo `VITE_` podem ficar disponíveis no navegador. Nunca coloque senhas, tokens ou chaves privadas nelas.

### 7. Instalar as dependências

Na raiz do projeto, instale as dependências de cada aplicação.

```bash
cd backend
npm ci
cd ../frontend
npm ci
cd ..
```

O comando `npm ci` utiliza as versões registradas nos arquivos `package-lock.json`. É necessário ter conexão com a internet para baixar as dependências quando elas não estão disponíveis localmente.

## Executar o sistema

O MySQL, a API e o frontend precisam permanecer em execução. Abra dois terminais na raiz do projeto.

### Terminal 1 — Backend

```bash
cd backend
npm run verificar:banco
npm start
```

O verificador confirma se as tabelas, colunas e demais estruturas exigidas pela API estão presentes. Caso o banco seja compatível, a API será disponibilizada em:

```text
http://localhost:3000
```

Para confirmar a conexão com o banco, abra [http://localhost:3000/api/saude](http://localhost:3000/api/saude). A resposta esperada é:

```json
{"ok":true,"banco":"conectado"}
```

### Terminal 2 — Frontend

```bash
cd frontend
npm run dev
```

O Vite iniciará na porta 5173.

| Acesso | Endereço local |
| --- | --- |
| Aplicação | [http://localhost:5173](http://localhost:5173) |
| Login profissional | [http://localhost:5173/login](http://localhost:5173/login) |
| Painel profissional | [http://localhost:5173/dashboard](http://localhost:5173/dashboard) |
| Portal domiciliar | [http://localhost:5173/cuidado](http://localhost:5173/cuidado) |
| Recuperação de senha | [http://localhost:5173/recuperar-senha](http://localhost:5173/recuperar-senha) |
| Verificação do proxy da API | [http://localhost:5173/api/saude](http://localhost:5173/api/saude) |

Para encerrar a aplicação, pressione `Ctrl+C` em cada terminal.

## Criar a primeira conta profissional

O cadastro de fisioterapeutas é realizado por convite. Em uma instalação limpa, não existe uma senha padrão.

Com o MySQL conectado e o backend configurado, abra um terceiro terminal na raiz do projeto.

```bash
cd backend
npm run convite:profissional -- gerar
```

Também é possível restringir o convite a um endereço de e-mail.

```bash
npm run convite:profissional -- gerar profissional@example.com
```

Substitua o endereço do exemplo pelo e-mail do profissional. O comando retorna um link no seguinte formato:

```text
http://localhost:5173/cadastro-profissional#TOKEN_DO_CONVITE
```

1. Copie o link completo gerado e abra-o no navegador, com o frontend em execução.
2. Informe nome completo, registro profissional, e-mail, senha e confirmação de senha.
3. Para uma conta fictícia de demonstração, utilize um registro fictício e exclusivo no formato `CREFITO-7/123456-F`. A validação é sintática e não verifica a habilitação em um conselho profissional.
4. Utilize uma senha com pelo menos 12 caracteres e máximo de 72 bytes.
5. Conclua o cadastro e entre pelo login profissional.

O convite profissional possui validade de 48 horas e uso único. O token completo só é exibido na geração. Não o publique em capturas de tela, logs ou mensagens públicas.

### Gerenciamento de convites profissionais

Execute estes comandos na pasta `backend`, utilizando o terminal de administração autorizado.

| Comando | Função |
| --- | --- |
| `npm run convite:profissional -- listar` | Consultar situação dos convites |
| `npm run convite:profissional -- revogar 1` | Revogar um convite específico (substitua 1 pelo ID real) |
| `npm run convite:profissional -- desativar-conta profissional@example.com` | Desativar uma conta profissional, preservando seus registros |

Os scripts `npm run criar:fisioterapeuta` e `npm run redefinir:senha-fisioterapeuta` também estão disponíveis para operações administrativas de teste, mediante configuração específica no `.env`. O primeiro exige o CREFITO inicial e uma senha com no mínimo 12 caracteres. Prefira o cadastro por convite e a recuperação normal. Remova qualquer senha inicial do arquivo de ambiente depois da operação.

## Roteiro de demonstração

Sugestão para validar a instalação e conhecer o fluxo básico. Utilize somente dados fictícios.

### 1. Cadastro de paciente e rotina

1. Entre com a conta profissional.
2. No painel, selecione **Novo paciente**.
3. Informe nome completo, nascimento válido e patologia fictícia; preencha contatos opcionais apenas com dados de teste.
4. Abra a criação de uma nova rotina para o paciente.
5. Cadastre um exercício no catálogo, se estiver vazio. Informe parâmetros e dias da semana. Utilize uma vigência que inclua o dia da demonstração.
6. Salve a rotina.
7. Opcionalmente, consulte a seção de medicamentos. Ao testar, utilize informações explicitamente fictícias, sem orientar uso real de qualquer medicamento.

### 2. Ativação de acesso domiciliar

1. Abra o acompanhamento clínico do paciente e selecione **Configurar acesso**.
2. Crie o acesso familiar ou a equipe de cuidadores, conforme as permissões necessárias.
3. Gere e copie o convite.
4. Abra o link em outra janela ou no celular e conclua a ativação.
5. Defina a senha quando o convite exigir a criação de uma conta.
6. Entre pelo portal domiciliar.

### 3. Check-in, autoria e alertas

1. No portal, consulte a rotina do dia.
2. Registre o resultado dos exercícios, por exemplo, parcialmente realizado.
3. Informe uma observação e um nível de dor fictício, como 8/10, para demonstrar a regra de geração de alerta.
4. Informe o telefone de teste e selecione a identificação existente ou cadastre nome completo e confirme o telefone.
5. Confirme o envio.
6. Volte ao painel profissional, consulte o registro, verifique o contato e registre análise da ocorrência.
7. Encerre a ocorrência após a análise. Consulte o histórico e o livro de frequência.

### 4. Acompanhamento familiar e preservação do histórico

Crie um acesso familiar com permissão de consulta e verifique as informações disponibilizadas. Confirme que as ações de registro estão restritas.

Após existir um check-in, edite a rotina e confira o versionamento. Cadastros, rotinas anteriores e os parâmetros históricos dos exercícios devem ser preservados conforme as regras de negócio.

## Recuperação de senha e e-mail

A recuperação de senha utiliza links temporários enviados por e-mail. A configuração SMTP não é necessária para cadastrar pacientes, criar rotinas ou testar check-ins locais, mas é necessária para verificar o envio real, a recuperação por e-mail e a alteração de e-mail profissional.

### Configurar um servidor SMTP

Exemplo de configuração compatível com o transporte SMTP no código:

```dotenv
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM=
```

Preencha os campos com uma conta autorizada para enviar mensagens, a credencial SMTP fornecida pelo provedor e um remetente permitido. Quando o provedor exigir, utilize uma senha de aplicativo específica. Consulte as instruções do seu provedor de e-mail. Para a porta 587, a configuração usada no exemplo permite a negociação STARTTLS. Para um serviço configurado com TLS implícito na porta 465, ajuste `SMTP_SECURE=true` de acordo com as instruções do provedor.

Reinicie o backend após editar a configuração. Confira `ORIGEM_PUBLICA_FRONTEND` para que os links apontem ao endereço que o destinatário consegue abrir.

### Testar o fluxo

1. Acesse a opção **Esqueci minha senha** (ou a rota `/recuperar-senha`).
2. Informe o e-mail verdadeiro da conta de demonstração.
3. Confira a caixa de entrada e a pasta de spam.
4. Abra o link válido e defina a nova senha.
5. Entre novamente com a nova credencial.

O link de recuperação possui validade de 30 minutos. A mensagem da solicitação pública é genérica por segurança; o recebimento depende de uma conta ativa e da configuração e entrega do servidor de e-mail.

O fisioterapeuta também pode iniciar a recuperação assistida para um acesso domiciliar autorizado no acompanhamento clínico, confirmando sua senha profissional. O usuário é encaminhado ao fluxo de recuperação da própria conta.

## Acesso pelo celular e pela internet

### 1. Testar na mesma rede Wi-Fi

O Vite está configurado para aceitar conexões da rede local. Mantenha os dois processos em execução.

No Windows, execute:

```powershell
ipconfig
```

Identifique o IPv4 da conexão de rede ativa. Por exemplo, se o computador utiliza `192.168.15.108`, abra no celular:

```text
http://192.168.15.108:5173/cuidado
```

Para gerar convites acessíveis por esse endereço, configure no backend:

```dotenv
ORIGEM_FRONTEND=http://localhost:5173,http://192.168.15.108:5173
ORIGEM_PUBLICA_FRONTEND=http://192.168.15.108:5173
```

Substitua o IP de exemplo pelo IP do seu computador e reinicie a API. O celular e o computador precisam estar na mesma rede, com comunicação permitida pelo firewall. Não desative o firewall indiscriminadamente. A API continua sendo acessada pelo proxy do frontend; não é necessário expor a porta 3000.

HTTP na rede local deve ser reservado a testes com dados fictícios, em ambiente de confiança.

### 2. Testar em redes diferentes com Cloudflare Tunnel (opcional)

Os domínios temporários `.trycloudflare.com` estão permitidos na configuração atual do Vite.

Com o [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) instalado e backend/frontend em execução, abra outro terminal:

```bash
cloudflared tunnel --url http://127.0.0.1:5173
```

Copie o domínio HTTPS retornado pelo cloudflared e configure no `backend/.env`:

```dotenv
ORIGEM_FRONTEND=http://localhost:5173
ORIGEM_PUBLICA_FRONTEND=https://seu-tunel.trycloudflare.com
```

Se desejar configurar a prévia dos links, coloque a mesma origem em `frontend/.env`:

```dotenv
VITE_ORIGEM_PUBLICA=https://seu-tunel.trycloudflare.com
```

Reinicie a API e o Vite após as alterações. Abra o endereço HTTPS real no navegador e teste o acesso a `/api/saude` pela origem pública. Gere os convites utilizando a nova origem.

**O Quick Tunnel é temporário.** Se for encerrado ou perder a validade, o endereço antigo poderá deixar de resolver. Gere outro túnel, atualize as origens e os links enviados. Mantenha o cloudflared, o frontend e o backend em execução durante a demonstração.

Um túnel torna a aplicação acessível pela internet. Use dados fictícios, controle os convites compartilhados e encerre a exposição após os testes. Não utilize o servidor de desenvolvimento e um túnel temporário como implantação definitiva para dados reais de pacientes.

## Testes e qualidade

### Backend

Com as dependências instaladas, execute a partir da raiz:

```bash
cd backend
npm run verificar:banco
npm test
```

A primeira operação consulta a estrutura do banco MySQL configurado. A suíte automatizada inclui simulações de banco e verificações do código, cobrindo autenticação, convites, autorização, cadastro, versionamento, check-ins, transações, ocorrências e auditoria.

### Frontend

Em outro terminal, a partir da raiz:

```bash
cd frontend
node --test
npm run lint
npm run build
```

O último comando gera os arquivos estáticos em `frontend/dist`. Para conferir a compilação localmente, pare o Vite de desenvolvimento, mantenha a API funcionando e execute:

```bash
npm run preview
```

O preview também utiliza a porta 5173 e o proxy da API nesta configuração. É destinado à verificação local do build, não à publicação definitiva.

### Integração

Com as dependências de backend e frontend instaladas, na raiz do projeto:

```bash
node integracao/perfil.mjs
```

O ensaio utiliza React, HTTP local, Express e JWT, com SQLite em memória adaptado às consultas testadas. Verifica gravação, conflitos, auditoria e ciclo de vida do paciente. Ele não se conecta à base real do MySQL nem reproduz integralmente os bloqueios concorrentes do InnoDB.

### Resultados registrados na revisão de referência

| Verificação | Resultado registrado |
| --- | --- |
| Testes do backend | 146 aprovados, 0 falhas |
| Testes do frontend | 28 aprovados, 0 falhas |
| ESLint | Aprovado |
| Build | Aprovado |
| Ensaio de integração de perfil | Aprovado |

Os relatórios da revisão estão em [testes-resultados/](testes-resultados/). Estes resultados correspondem às verificações registradas no pacote da main e não substituem uma nova execução após mudanças de código. A homologação com MySQL real, navegador, celular e SMTP deve ser realizada no ambiente escolhido.

## Atualizar uma instalação existente

1. Faça backup do código, dos arquivos `.env` e do banco.
2. Confira a situação do repositório com `git status` e preserve alterações locais.
3. Atualize a branch desejada pelo fluxo Git da equipe.
4. Compare os arquivos `.env.example` com a configuração local, sem sobrescrever credenciais.
5. Instale as dependências caso os arquivos de lock tenham sido alterados.
6. Execute `npm run verificar:banco` em backend. Se estiver compatível, não execute SQL novamente.
7. Caso sejam necessárias migrações, identifique quais mudanças já foram aplicadas e teste em uma cópia da base.
8. Reinicie as duas aplicações e execute os testes.

Após a integração da atualização de suporte, confira as instruções e variáveis de ambiente da nova revisão antes de reiniciar o Vite ou recompilar o frontend.

## Solução de problemas

| Problema | Verificação e solução |
| --- | --- |
| `vite` não é reconhecido | Execute `npm ci` dentro de frontend. Confirme que o comando terminou sem erros. |
| `npm ci` retorna EPERM no Windows | Pare o Vite e outros processos que estejam usando as dependências desta aplicação. Feche a IDE se necessário. Se arquivos permanecerem bloqueados, reinicie o Windows e tente novamente. Preserve package-lock.json. |
| PowerShell impede npm.ps1 | Utilize `npm.cmd` nos mesmos comandos, por exemplo `npm.cmd ci` e `npm.cmd run dev`. |
| `ECONNREFUSED` para MySQL | Confirme que o MySQL Server está iniciado e que host e porta estão corretos. |
| `ER_ACCESS_DENIED_ERROR` | Confira usuário, senha e permissões do MySQL. |
| Tabela ou coluna ausente | Execute `npm run verificar:banco`. Confirme a versão do banco e utilize as migrações necessárias em uma cópia antes de alterar dados. |
| Erro em SEGREDO_JWT | Gere uma chave aleatória e preencha backend/.env. O servidor exige pelo menos 32 caracteres. |
| Porta 3000 ou 5173 ocupada | Identifique e encerre somente o processo desta aplicação que estiver duplicado. Se mudar portas, ajuste proxy e origens de forma consistente. |
| Tela abre, mas não carrega informações | Teste `http://localhost:3000/api/saude` e depois `http://localhost:5173/api/saude`. Verifique o terminal da API. |
| Convite abre localhost em outro dispositivo | Ajuste `ORIGEM_PUBLICA_FRONTEND` para a origem acessível ao destinatário e gere um novo link. |
| Convite inválido, expirado ou utilizado | Verifique a situação do convite e gere outro quando necessário. Preserve o link completo, incluindo o fragmento após #. |
| Link Cloudflare não resolve ou túnel não encontrado | Confirme que o cloudflared está ativo. Se o endereço deixou de existir, gere um novo túnel e ajuste as origens. |
| Recuperação de senha não chega | Confira e-mail cadastrado, configuração SMTP, logs do backend e pasta de spam. Verifique se o provedor rejeitou o destinatário ou o remetente. |
| Aviso de variável VITE_ORIGEM_PUBLICA | A origem para imagem de compartilhamento é opcional. Confira se os arquivos do frontend correspondem à versão atual e se frontend/.env foi configurado, quando necessário. |

## Segurança e limites do MVP

O Cuidar+ é um projeto acadêmico em fase de MVP. O sistema utiliza controles de autenticação, autorização, separação por paciente, validação de dados e histórico de alterações. Esses mecanismos precisam ser homologados no ambiente final antes de uma utilização com informações clínicas reais.

- Não publique arquivos `.env`, tokens, chaves, dumps de banco com dados pessoais ou credenciais.
- Restrinja as contas e os vínculos ao mínimo necessário.
- Utilize HTTPS, infraestrutura adequada, backups, monitoramento e revisão de segurança em uma eventual implantação.
- Os alertas organizam registros que exigem avaliação profissional. O sistema não é um serviço de emergência.
- O módulo de medicamentos é destinado à organização de uma prescrição existente. O sistema não realiza prescrições ou recomendações de medicamentos e a validação estrutural não comprova que uma transcrição está clinicamente correta.
- A confirmação de autoria por telefone é uma identificação declarada pelo usuário autenticado. Não comprova por si só a propriedade do telefone.
- A validação de CREFITO verifica o formato e não verifica o registro nos sistemas do conselho profissional.
- O envio automático de lembretes pelo WhatsApp e a gamificação completa não integram o escopo atual. Foram priorizados os fluxos de acompanhamento e frequência.
- Para a publicação definitiva, a aplicação compilada deverá ser servida por um servidor web com HTTPS, fallback das rotas React para `index.html` e encaminhamento de `/api` à API Express, mantendo o MySQL em rede privada.

---

**Cuidar+ — IFBA | Campus Vitória da Conquista | ACEX II**
