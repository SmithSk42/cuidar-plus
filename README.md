# Cuidar+ — Cuidado além da clínica

Sistema de acompanhamento fisioterapêutico domiciliar que aproxima o fisioterapeuta, o paciente e sua rede de cuidado. Permite organizar rotinas de reabilitação, registrar atividades realizadas em casa e acompanhar a evolução do paciente.

**Instituição:** IFBA — Campus Vitória da Conquista  
**Curso:** Bacharelado em Sistemas de Informação — ACEX II  
**Professor:** Cláudio Rodolfo Sousa de Oliveira  
**Equipe:** Osmir Meira, Sérgio Emilio, Luis Felipe, Sávio Neri, Filipe Alves e Lucas Oliveira.

- [GitHub do projeto](https://github.com/SmithSk42/cuidar-plus)
- [Gestão das atividades no Jira](https://ifba-team-acexii.atlassian.net/jira/software/projects/CUIDAR/list)

## Leia antes de instalar

> [!CAUTION]
> **NÃO APAGUE O BANCO EXISTENTE.**
>
> - Use `database/instalacao_limpa.sql` **uma única vez**, em uma base nova e vazia. O arquivo não possui `DROP DATABASE`, mas contém a criação de tabelas, views e triggers; não é um script de atualização.
> - **Não execute `database/cuida_mais.sql` em uma instalação já utilizada.** Ele executa `DROP DATABASE IF EXISTS cuidar_plus;`, elimina as contas, pacientes, rotinas e registros daquela base e cria uma demonstração com dados fictícios.
> - Se mudar o semestre ou a equipe de manutenção, conserve a base e os segredos da instalação que será continuada. Faça backup antes de qualquer atualização.
> - A versão de entrega utiliza o esquema consolidado. As migrações antigas foram retiradas da árvore principal; futuros ajustes de estrutura devem ser planejados pelo novo grupo, com backup e validação.

**Cadastro do professor:** não há login padrão na base limpa. O responsável pelo servidor entra na pasta `backend` e, após configurar o banco e instalar as dependências, executa:

```bash
npm run convite:profissional -- gerar
```

O terminal fornece um link de acesso individual. Abra-o para cadastrar o profissional. Não é necessário criar uma caixa postal, configurar Gmail/SMTP ou esperar um e-mail chegar para fazer esse cadastro. O endereço digitado é o identificador da conta do Cuidar+; o sistema não cria contas de e-mail externas.

## Índice

- [Visão geral e funcionalidades](#visão-geral-e-funcionalidades)
- [Tecnologias e arquitetura](#tecnologias)
- [Instalação local](#instalação-local--passo-a-passo)
  - [1. Pré-requisitos](#1-pré-requisitos)
  - [2. Baixar o projeto](#2-baixar-o-projeto)
  - [3. Configurar o banco de dados](#3-configurar-o-banco-de-dados)
  - [4. Configurar o backend (.env)](#4-configurar-o-backend)
  - [5. Instalar e iniciar o sistema](#5-instalar-e-iniciar-o-sistema)
- [6. Criar a primeira conta de fisioterapeuta](#6-criar-a-primeira-conta-de-fisioterapeuta)
- [7. Fluxo de utilização](#7-fluxo-de-utilização)
- [8. Testes automatizados](#8-testes-automatizados)
- [9. Problemas comuns](#9-problemas-comuns)
- [10. Administração de contas e convites](#10-administração-de-contas-e-convites)
- [11. Configuração opcional de e-mail](#11-configuração-opcional-de-e-mail)
- [12. Acesso remoto com Cloudflare Tunnel](#12-acesso-remoto-com-cloudflare-tunnel-gratuito-e-opcional)
- [13. Backup e continuidade entre semestres](#13-backup-e-continuidade-entre-semestres)
- [14. Referência técnica e manutenção](#14-referência-técnica-e-manutenção)
- [15. Checklist de entrega ao próximo grupo](#15-checklist-de-entrega-ao-próximo-grupo)

## Visão geral e funcionalidades

O Cuidar+ organiza o acompanhamento fora do consultório. O profissional planeja os cuidados, o paciente e sua rede consultam o que lhes é autorizado, e a equipe de cuidadores registra a execução das atividades.

| Módulo | Funcionalidades |
| --- | --- |
| Acesso profissional | Cadastro por convite de uso único, login, perfil, troca de e-mail mediante confirmação e recuperação de senha. |
| Pacientes | Cadastro, consulta, edição de informações, situação ativa/inativa/alta e isolamento de pacientes por profissional. |
| Rotinas e exercícios | Catálogo, criação e edição de exercícios, séries, repetições, duração, dias da semana, vigência, suspensão/retomada e versionamento para preservar o histórico. |
| Medicamentos | Organização de medicamentos já prescritos, horários e registro da situação de administração; não realiza prescrição médica. |
| Rede de cuidado | Conta da equipe de cuidadores vinculada ao paciente; convites individuais para familiar ou paciente; permissões, revogação e histórico de acessos. |
| Portal domiciliar | Consulta de atividades, check-ins, registros de medicamentos e ocorrências, conforme permissões do vínculo. |
| Identificação de autores | Identificação de cuidadores por telefone e nome, reaproveitamento da identificação e correções de autoria auditadas. |
| Acompanhamento clínico | Livro de frequência, histórico, nível de dor, alertas, análise e encerramento de ocorrências. |
| Segurança | Autorização no backend, tokens JWT, senhas com hash, isolamento de registros, limites de requisições e auditoria de determinadas operações. |
| Suporte técnico | Preparação de mensagem e abertura opcional do WhatsApp para envio manual; sem integração automática de tickets ou mensagens. |
| Informações de versão | Rodapé com versão, ambiente e revisão Git quando disponível. |

**Limites:** trata-se de um MVP acadêmico; não constitui prontuário clínico certificado, serviço de emergência ou garantia de monitoramento contínuo. Alertas são registros no sistema, não chamadas a serviços de emergência. Não pressupõe automação de WhatsApp, gamificação com troféus, integração com conselhos profissionais, diagnóstico nem notificações externas contínuas. Para avaliação e desenvolvimento, use somente dados fictícios. Uso clínico real exige avaliação institucional, proteção de dados, segurança, privacidade e validação profissional próprias.

## Tecnologias

- **Frontend:** React, Vite e Tailwind CSS.
- **Backend:** Node.js, Express e API REST.
- **Banco de dados:** MySQL 8.
- **Autenticação:** JWT, bcrypt e controle de permissões no backend.
- **Comunicação:** Express, mysql2, Nodemailer (SMTP opcional), proxy Vite.
- **Acesso móvel:** interface web responsiva/PWA; não é necessário instalar aplicativo nativo.

```text
Navegador (PC ou celular)
          |
          | HTTP local / HTTPS pelo Cloudflare (opcional)
          v
Frontend React / Vite :5173
          |
          | /api (proxy interno)
          v
Backend Express :3000
          |
          | conexão MySQL
          v
MySQL :3306 (somente ambiente do servidor)
```

O banco fica no servidor, não no navegador. Todos que acessam a mesma instalação trabalham com a mesma base, respeitando os vínculos e as permissões. Não compartilhe a senha do MySQL ou chaves JWT com os usuários.

## Estrutura do projeto

```text
cuidar-plus/
├── backend/     # API, regras de negócio e testes
├── frontend/    # Painel profissional e portal domiciliar
├── database/    # Esquema consolidado e base de demonstração
├── integracao/  # Roteiro complementar de integração simulada
├── docs/imagens/ # Capturas de tela deste manual
└── README.md
```

## Instalação local — passo a passo

Este é o roteiro recomendado para a avaliação acadêmica em um computador novo. Não é necessário usar túnel, hospedagem, WhatsApp ou serviço de e-mail para executar o fluxo principal.

## 1. Pré-requisitos

Instale:

- [Node.js](https://nodejs.org/) — versão 24 LTS recomendada (inclui npm).
- [MySQL Server](https://dev.mysql.com/downloads/mysql/) — versão 8.0.16 ou superior da série 8.
- [MySQL Workbench](https://dev.mysql.com/downloads/workbench/) — recomendado para importar o SQL.
- [Git](https://git-scm.com/) — para baixar o repositório.

Instale o MySQL **Server**, não apenas o Workbench. Durante a configuração do servidor, defina e guarde a senha do usuário MySQL que será utilizado (por exemplo, `root`). A porta padrão é 3306. O Workbench é somente o cliente gráfico.

No Windows, se o serviço estiver parado, abra `services.msc`, localize o serviço MySQL correspondente à sua instalação (o nome pode variar) e inicie-o.

Abra o CMD, PowerShell ou Bash (também pode ser o terminal integrado da IDE) e confirme:

```bash
node -v
npm -v
git --version
```

Recomenda-se Node.js 24 (com npm). Se algum comando não for reconhecido, instale o programa correspondente e reabra o terminal. O Git é necessário apenas para clonar/atualizar o repositório; o ZIP também funciona.

**Qual computador instalar?** Em uma avaliação individual, o professor instala tudo em seu computador. No trabalho em grupo, basta um computador operar como servidor para todos acessarem a mesma base. Os demais participantes só precisam de um navegador para usar o sistema. Para desenvolver código localmente, cada participante pode clonar e usar uma base própria de testes.

## 2. Baixar o projeto

Abra um terminal na pasta em que deseja salvar o sistema:

```bash
git clone https://github.com/SmithSk42/cuidar-plus.git
cd cuidar-plus
```

Se baixou o ZIP pelo GitHub, extraia-o e abra o terminal na pasta que contém `backend`, `frontend` e `database`.

Se clonou com Git, confirme a versão:

```bash
git branch --show-current
git status
git log -1 --oneline
```

Você pode seguir pelo mesmo terminal do sistema ou abrir a pasta clonada diretamente na IDE de sua preferência: IntelliJ IDEA, WebStorm ou Visual Studio Code. No IntelliJ, use **File > Open**, selecione a pasta `cuidar-plus` e abra a aba **Terminal**. No VS Code, use **File > Open Folder** e **Terminal > New Terminal**. A IDE é opcional; Node.js/npm e MySQL Server continuam necessários.

> [!TIP]
> Identifique o tipo de terminal antes de copiar comandos. No CMD, a linha costuma começar com `C:\...`; no PowerShell, com `PS C:\...`; no Linux/macOS, o terminal costuma usar Bash ou shell semelhante. Quando houver comandos diferentes, escolha **apenas o bloco correspondente ao seu terminal**.

A raiz é a pasta que contém `backend`, `frontend` e `database`. Se estiver em uma pasta diferente, volte à raiz antes de iniciar a próxima etapa. No Windows, para mudar inclusive de unidade, use `cd /d "CAMINHO_DO_PROJETO"` no CMD ou `Set-Location "CAMINHO_DO_PROJETO"` no PowerShell. No Bash, use `cd "CAMINHO_DO_PROJETO"`. Substitua pelo caminho real.

## 3. Configurar o banco de dados

Para uma instalação nova (não para iniciar novamente um sistema já configurado):

1. Abra o MySQL Workbench e conecte-se ao servidor local (host `localhost`, porta `3306`, usuário e senha definidos na instalação).
2. Em uma aba de consulta, execute `SELECT VERSION();` e `SHOW DATABASES;` para confirmar a conexão e conferir se já existe um banco chamado `cuidar_plus`.
3. Se o banco ainda não existir, selecione **File > Open SQL Script** e abra [database/instalacao_limpa.sql](database/instalacao_limpa.sql).
4. Execute o script completo (ícone de raio para executar todo o SQL; não apenas a instrução selecionada). Confira se não houve erros no painel **Action Output**.
5. Atualize a lista de esquemas. Execute as consultas abaixo em uma nova aba:

```sql
USE cuidar_plus;
SHOW TABLES;
SELECT COUNT(*) AS contas_profissionais FROM fisioterapeutas;
```

Na instalação limpa, a contagem de contas profissionais deve ser zero. Isso é esperado: a primeira conta será cadastrada com um convite, não com um INSERT manual.

**Já existe um banco `cuidar_plus`?** Não execute o script sobre ele. Para testar em paralelo, abra uma cópia de `instalacao_limpa.sql` no Workbench, altere apenas o nome do banco nas instruções iniciais `CREATE DATABASE IF NOT EXISTS cuidar_plus` e `USE cuidar_plus;` para `cuidar_plus_teste`. Confirme que esse nome também não existe, execute a cópia e utilize `BANCO_NOME=cuidar_plus_teste` no backend. Nas consultas de verificação, use esse mesmo nome. Não use `DROP DATABASE` para liberar o nome.

O script de instalação limpa contém a estrutura consolidada. A base inicia sem contas profissionais; os dados serão cadastrados durante o uso. Não é necessário executar scripts adicionais na primeira instalação.

| Arquivo SQL | Finalidade |
| --- | --- |
| `database/instalacao_limpa.sql` | **Use este arquivo** para a avaliação em uma base nova. |
| `database/cuida_mais.sql` | Base de demonstração antiga com dados fictícios; contém `DROP DATABASE` e apaga o banco existente. Não use neste roteiro. |

> [!CAUTION]
> Nunca execute scripts de recriação ou atualização em um banco com dados a preservar sem backup e revisão. Se a importação falhar parcialmente, leia o primeiro erro do Workbench antes de tentar novamente.

## 4. Configurar o backend

O arquivo `backend/.env` contém a configuração particular da instalação. Ele é carregado pelo Node.js e define como a API se conecta ao banco, protege as contas e gera links. **Não é a senha de login do Cuidar+.**

### 4.1. Criar o arquivo .env

Na raiz do projeto, copie [backend/.env.example](backend/.env.example) para `backend/.env`. Se preferir, faça uma cópia do arquivo pela IDE e renomeie-a para `.env` (não renomeie o original).

Escolha somente o comando do seu terminal.

**Windows — CMD:**

```cmd
if not exist backend\.env copy backend\.env.example backend\.env
```

**Windows — PowerShell:**

```powershell
if (-not (Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
```

**Linux/macOS — Bash:**

```bash
[ -f backend/.env ] || cp backend/.env.example backend/.env
```

Os comandos preservam um `.env` existente. Abra o arquivo novo em sua IDE ou editor de texto. No Windows, se preferir, use `notepad backend\.env` na raiz. Confira que o nome não ficou `.env.txt`.

> [!CAUTION]
> **Nunca publique o arquivo .env no GitHub.** Ele contém senhas e chaves secretas. Somente o `.env.example`, sem credenciais privadas, deve ser compartilhado. Não copie a configuração privada de outro integrante.

### 4.2. Servidor e endereços — inicialmente local

```dotenv
PORTA=3000
ORIGEM_FRONTEND=http://localhost:5173
ORIGEM_PUBLICA_FRONTEND=http://localhost:5173
```

| Variável | Finalidade |
| --- | --- |
| `PORTA` | Porta em que o backend será iniciado. |
| `ORIGEM_FRONTEND` | Endereços permitidos na comunicação com a API. |
| `ORIGEM_PUBLICA_FRONTEND` | Endereço usado nos links de cadastro, convites e recuperação de senha. |

> [!NOTE]
> Para testar no mesmo computador, mantenha os valores acima. Configure o Cloudflare somente depois que o sistema estiver funcionando localmente (seção 12). Não coloque a porta 3000 nas origens do frontend.

### 4.3. Banco de dados MySQL

```dotenv
BANCO_HOST=localhost
BANCO_PORTA=3306
BANCO_USUARIO=root
BANCO_SENHA=
BANCO_NOME=cuidar_plus
```

| Variável | O que preencher |
| --- | --- |
| `BANCO_HOST` | Endereço do MySQL; mantenha localhost se ele roda no mesmo PC. |
| `BANCO_PORTA` | Porta do MySQL; normalmente 3306. |
| `BANCO_USUARIO` | Usuário cadastrado no MySQL (root no exemplo local). |
| `BANCO_SENHA` | Sua senha do MySQL, definida durante a instalação. |
| `BANCO_NOME` | Nome exato da base criada no Workbench. |

> [!IMPORTANT]
> **Preencha a senha correta do MySQL** e confira o nome do banco. Não é a senha do GitHub, do computador ou do Cuidar+. Se a senha tiver espaços ou `#`, use aspas no arquivo. Se criou uma base de teste paralela, use `BANCO_NOME=cuidar_plus_teste` em vez de `cuidar_plus`. Não altere o nome na instalação nova padrão.

### 4.4. Gerar as duas chaves de segurança (obrigatório)

| Variável | Para que serve |
| --- | --- |
| `SEGREDO_JWT` | Assinatura e validação dos tokens de autenticação e sessões. |
| `SEGREDO_CONVITES` | Proteção dos convites de cadastro e acesso. |

> [!IMPORTANT]
> **NÃO PULE ESTA ETAPA.** As duas chaves devem ser geradas antes de iniciar o backend. São segredos internos, não senhas que o usuário digita no login. Gere valores aleatórios e diferentes, nunca reutilize o mesmo valor.

**Passo 1 — Gerar a chave JWT.** Execute no terminal, com Node.js instalado:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Copie os 64 caracteres exibidos, sem espaços ou quebras de linha, e cole depois de `SEGREDO_JWT=` no arquivo `backend/.env`.

**Passo 2 — Gerar a chave dos convites.** Execute novamente:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Copie o novo resultado e cole depois de `SEGREDO_CONVITES=`.

**Passo 3 — Conferir os dois campos:**

```dotenv
# Cole a primeira chave gerada aqui
SEGREDO_JWT=

# Cole a segunda chave gerada aqui
SEGREDO_CONVITES=
```

> [!WARNING]
> Não deixe os campos vazios e não copie valores ilustrativos. Gere as chaves apenas na primeira configuração; preserve-as ao reiniciar ou atualizar a instalação. Alterá-las pode invalidar sessões e convites existentes.

### 4.5. SMTP — configuração opcional

```dotenv
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM=
```

> [!NOTE]
> **Não precisa configurar e-mail para rodar o Cuidar+.** O cadastro profissional usa um convite gerado pelo terminal, sem envio automático de e-mail. Deixe SMTP_USER, SMTP_PASS e SMTP_FROM vazios se não quiser configurar o remetente. A recuperação de senha por e-mail e a alteração de e-mail profissional dependem de um SMTP funcional (seção 11).

### 4.6. Conferência final

Antes de iniciar o sistema, confirme que o `.env` está dentro da pasta backend e salve o arquivo. Use o exemplo abaixo como checklist, não como arquivo pronto com todas as credenciais.

```dotenv
# SERVIDOR — mantenha assim no modo local
PORTA=3000
ORIGEM_FRONTEND=http://localhost:5173
ORIGEM_PUBLICA_FRONTEND=http://localhost:5173

# MYSQL — informe suas credenciais e o banco correto
BANCO_HOST=localhost
BANCO_PORTA=3306
BANCO_USUARIO=root
BANCO_SENHA=
BANCO_NOME=cuidar_plus

# SEGURANÇA — preencha com duas chaves geradas na seção 4.4
SEGREDO_JWT=
SEGREDO_CONVITES=

# SMTP — opcional na instalação de teste
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM=
```

- [ ] MySQL em execução e banco correto criado.
- [ ] Arquivo backend/.env criado e salvo.
- [ ] Senha e usuário do banco conferidos.
- [ ] SEGREDO_JWT e SEGREDO_CONVITES preenchidos e diferentes.
- [ ] Endereços locais corretos.
- [ ] Nenhuma credencial privada enviada ao GitHub.

As variáveis auxiliares de criação/redefinição manual de conta profissional são opcionais (seção 10). Não são necessárias para cadastrar a primeira conta por convite.

## 5. Instalar e iniciar o sistema

O Cuidar+ precisa de três serviços funcionando simultaneamente: MySQL, backend (API) e frontend (interface). MySQL é um serviço do sistema operacional; para os outros dois, use terminais separados. No IntelliJ, abra a aba Terminal e clique no botão **+** para criar outras abas; no CMD/PowerShell, abra outra janela ou aba. Cada terminal deve começar na raiz do projeto.

Antes de iniciar, encerre qualquer outra instância antiga do Cuidar+ nas portas 3000 e 5173.

Execute cada comando separadamente. Só prossiga quando o comando anterior terminar sem erro. O `npm ci` requer acesso ao registro de pacotes npm e utiliza as versões fixadas nos arquivos `package-lock.json`. Não é necessário instalar dependências na raiz.

### 5.1. Terminal 1 — Backend

```bash
cd backend
```

Instale as dependências:

```bash
npm ci
```

Depois verifique a estrutura:

```bash
npm run verificar:banco
```

O verificador deve exibir:

```text
Banco Cuidar+ compatível: 33 tabelas e 2 views.
```

Se houver erro, corrija a configuração antes de continuar. No mesmo terminal, execute:

```bash
npm start
```

Resultado esperado:

```text
API Cuidar+ disponível em http://localhost:3000
```

> [!IMPORTANT]
> **Não feche o Terminal 1.** É normal o comando `npm start` não retornar ao prompt. O backend está executando. Pressionar Ctrl+C encerra o servidor.

### 5.2. Verificar a API

Confira a conexão abrindo no navegador:

[http://localhost:3000/api/saude](http://localhost:3000/api/saude)

Resposta esperada:

```json
{"ok":true,"banco":"conectado"}
```

### 5.3. Terminal 2 — Frontend

Abra um **segundo terminal** (botão + no terminal integrado da IDE), sem interromper o primeiro. Confirme que está na raiz, não dentro de backend.

**Opcional: habilitar o canal de suporte via WhatsApp.** A partir da raiz, copie o arquivo `frontend/.env.example` para `frontend/.env` antes de iniciar o Vite:

Windows (CMD):

```cmd
if not exist frontend\.env copy frontend\.env.example frontend\.env
```

Windows (PowerShell):

```powershell
if (-not (Test-Path frontend/.env)) { Copy-Item frontend/.env.example frontend/.env }
```

Linux ou macOS:

```bash
[ -f frontend/.env ] || cp frontend/.env.example frontend/.env
```

O exemplo contém o número de suporte configurado pela equipe. Deixe `VITE_WHATSAPP_SUPORTE` vazio se desejar apenas testar a preparação e cópia da mensagem, sem abrir WhatsApp. Esse valor é público no navegador. Não informe dados pessoais, clínicos ou credenciais ao testar o formulário. O rodapé de versão funciona mesmo sem essa configuração.

Agora, no Terminal 2:

```bash
cd frontend
```

```bash
npm ci
```

```bash
npm run dev
```

O Vite deve indicar que está pronto e mostrar o endereço local `http://localhost:5173/`.

> [!IMPORTANT]
> **Mantenha o Terminal 2 aberto também.**

### 5.4. Acessar o sistema

Acesse o sistema:

**[http://localhost:5173](http://localhost:5173)**

O Vite já encaminha as requisições para a API local. Não é necessário configurar uma URL separada no frontend nem expor o sistema à internet para a avaliação.

Mantenha o MySQL e os dois terminais em execução. Para verificar também o proxy do frontend, abra [http://localhost:5173/api/saude](http://localhost:5173/api/saude): a resposta JSON deve ser igual à da API.

### 5.5. Encerrar e iniciar novamente

Para encerrar, pressione `Ctrl+C` nos terminais do backend e frontend. Nas próximas execuções, não importe o SQL nem gere novas chaves: mantenha a configuração e execute apenas `npm start` em `backend` e `npm run dev` em `frontend`. Repita `npm ci` se as dependências forem removidas ou alteradas.

## 6. Criar a primeira conta de fisioterapeuta

O sistema utiliza cadastro por convite. Não existe usuário ou senha padrão na instalação limpa.

### 6.1. Terminal 3 — Gerar convite profissional

Abra um **terceiro terminal** na raiz (botão + no IntelliJ) e mantenha os dois anteriores ativos.

| Terminal | Atividade | Estado |
| --- | --- | --- |
| 1 | Backend | Em execução |
| 2 | Frontend | Em execução |
| 3 | Administração e convites | Novo terminal |

> [!IMPORTANT]
> Não é necessário criar uma caixa postal ou configurar SMTP. O comando entrega o link no terminal, e a pessoa cadastra seu próprio e-mail e senha no sistema.

Execute:

```bash
cd backend
npm run convite:profissional -- gerar
```

O terminal exibirá um link semelhante a:

```text
http://localhost:5173/cadastro-profissional#TOKEN_DO_CONVITE
```

### 6.2. Realizar o cadastro e login

1. Copie o link completo gerado pelo terminal.
2. Abra-o no navegador.
3. Informe nome completo, CREFITO, e-mail, senha e confirmação da senha. Para avaliação, use dados fictícios, por exemplo: nome `Profissional Teste`, e-mail `profissional@example.com` e CREFITO `CREFITO-7/123456-F`. Crie sua própria senha de teste.
4. Utilize uma senha de pelo menos 12 caracteres e no máximo 72 bytes.
5. Conclua o cadastro e entre com o e-mail e a senha definidos.

Para uma conta exclusivamente fictícia de teste, um exemplo de formato de registro é `CREFITO-7/123456-F`. A validação do sistema é de formato e não confirma o registro junto ao conselho profissional.

O convite é válido por 48 horas e pode ser utilizado uma única vez. Para criar outra conta profissional, gere um novo convite.

**Se preferir vincular o convite ao e-mail do professor desde a geração**, use o endereço desejado após `gerar` (exemplo fictício):

```bash
npm run convite:profissional -- gerar professor@example.com
```

Nesse caso, somente o e-mail vinculado poderá ser usado no cadastro. Em ambos os casos, o link aparece **no terminal** e deve ser copiado integralmente, inclusive o trecho após `#`. Não ocorre envio automático de e-mail. O comando deve ser executado pelo administrador no computador que tem acesso ao banco correto.

Se o sistema estiver operando por Cloudflare, configure a origem pública conforme a seção 12 antes de gerar os links. Se a conta já existir, faça login em `/login`; não tente criar outra com o mesmo e-mail ou CREFITO.

Após concluir o cadastro, o Terminal 3 pode ser fechado ou reservado para tarefas administrativas. Mantenha os Terminais 1 e 2 em execução.

Exemplos de endereço de login:

- Profissional: [http://localhost:5173/login](http://localhost:5173/login).
- Domiciliar: [http://localhost:5173/cuidado](http://localhost:5173/cuidado).

## 7. Fluxo de utilização

Utilize somente dados fictícios para a avaliação.

### 7.1. Cadastro de paciente

1. Entre no painel do fisioterapeuta.
2. Selecione a opção de cadastrar um novo paciente.
3. Preencha nome completo, data de nascimento e patologia principal (por exemplo, `Paciente Teste`, `01/01/2000` e `Condição fictícia`). E-mail, telefone e contato familiar são opcionais; se informar nome do familiar, informe também o telefone correspondente.
4. Salve o cadastro.

Os pacientes são vinculados ao profissional responsável, respeitando as permissões de acesso.

### 7.2. Criação da rotina

1. Selecione o paciente e abra **Nova rotina**.
2. Clique em **Novo exercício** no catálogo, caso esteja vazio. Informe os dados fictícios solicitados e salve.
3. Adicione o exercício à rotina e configure séries, repetições ou tempo de execução, dias da semana e observações.
4. Defina a vigência de modo que a rotina esteja ativa no dia da demonstração.
5. Salve a rotina.

O módulo de medicamentos também está presente para organizar as informações de uma prescrição já existente. Não é necessário preenchê-lo para testar uma rotina de exercícios. O sistema não prescreve medicamentos.

### 7.3. Acesso domiciliar

No acompanhamento clínico do paciente, localize **Acesso domiciliar** e clique em **Configurar acesso**. Há dois fluxos diferentes:

**Equipe de cuidadores (recomendado para testar o check-in):**

1. Selecione **Equipe de cuidadores**.
2. Informe um e-mail fictício diferente do profissional, uma senha de pelo menos 12 caracteres (até 72 bytes), o nome fictício de quem autorizou e marque a confirmação de autorização.
3. Clique em **Salvar acesso da equipe**. Essa operação cria a conta da equipe diretamente; não é necessário gerar convite individual.
4. Em uma janela anônima, abra [http://localhost:5173/cuidado](http://localhost:5173/cuidado) e entre com o e-mail e a senha da equipe.

**Familiar (para testar a consulta):**

1. Selecione **Familiar**, preencha nome, e-mail fictício e autorização.
2. Clique em **Gerar link seguro** e copie o link em **Convites pendentes**.
3. Abra o link em uma janela ou perfil de navegador separado, conclua a ativação e defina a senha quando solicitado.
4. Entre no portal domiciliar e consulte as informações permitidas.

Use somente dados fictícios. Não é necessário enviar e-mails ou mensagens para ativar esses acessos. Preserve a sessão profissional em outra janela; uma janela anônima fechada perde sua sessão.

### 7.4. Check-in e acompanhamento

1. Entre no portal com acesso de cuidador autorizado a registrar atividades.
2. Consulte a rotina ativa.
3. Registre o resultado dos exercícios: realizado, parcial ou não realizado.
4. Informe o nível de dor e observações fictícias.
5. Identifique o autor do relato pelo telefone fictício. Para uma identificação nova, informe o nome completo e confirme o telefone conforme solicitado.
6. Envie o check-in.
7. Volte ao painel profissional e confira os registros, o livro de frequência e o acompanhamento do nível de dor.

Quando o relato atende aos critérios de geração de alerta, o fisioterapeuta pode consultar a ocorrência, analisar o registro e encerrar o acompanhamento conforme o fluxo da aplicação.

O acesso familiar permite consultar as informações autorizadas. Os registros anteriores são preservados conforme as regras de versionamento e auditoria do sistema.

### 7.5. Suporte técnico e rodapé (opcional)

Abra **Suporte técnico**, selecione uma categoria, descreva uma situação fictícia e revise a mensagem. Sem número configurado, o sistema permite copiar a mensagem. Com número válido, a opção abre o WhatsApp; não envia automaticamente nem registra um chamado em banco. Não é necessário enviar uma mensagem real para testar.

No rodapé, confira versão, ambiente e revisão quando disponível. A revisão pode não aparecer se o projeto foi baixado em ZIP sem Git.

### 7.6. Situação do paciente, edição e histórico

No perfil e no acompanhamento clínico, o profissional pode atualizar os dados autorizados do paciente e gerenciar a situação do cadastro. Alta/inativação afetam o acesso domiciliar e as rotinas, sem equivaler à exclusão dos registros anteriores. Reativar o paciente não significa restabelecer automaticamente a situação de todas as rotinas: confira o estado do acompanhamento antes de criar novos registros.

Ao editar exercícios ou rotinas, o sistema utiliza mecanismos de versão e snapshots de registros. Não altere diretamente o banco para corrigir histórico. Utilize as opções de correção e informe o motivo quando solicitado.

### 7.7. Instalação como PWA

Para experimentar a versão compilada, encerre o Vite de desenvolvimento e execute, na pasta `frontend`:

```bash
npm run build
npm run preview
```

Neste repositório, o preview está configurado na porta **5173**, com o proxy da API já definido. Mantenha o backend e o MySQL ativos. O service worker é registrado no build de produção; o navegador pode oferecer a instalação do aplicativo web, conforme seus requisitos. No celular, use HTTPS (por exemplo, o túnel da seção 12). Não conte com registros clínicos offline ou sincronização automática sem testes específicos.

O preview é uma forma de conferir o build para homologação, não um servidor definitivo de produção.

## 8. Testes automatizados

> [!WARNING]
> Após a retirada das migrações históricas da main, alguns testes antigos do backend podem falhar por tentar abrir arquivos SQL removidos (ENOENT). Isso é uma pendência de manutenção dos testes, não indicação de falha na instalação limpa. O próximo grupo deve adaptar esses testes à estrutura consolidada e preservar a cobertura das regras de negócio. Não restaure ou execute scripts antigos sobre uma base em uso para resolver esse problema.

Com as dependências instaladas, abra novos terminais na raiz. Os testes unitários e de regressão utilizam dados simulados e verificações de código; não substituem a homologação com MySQL real.

**Backend:**

```bash
cd backend
npm test
```

**Frontend (a partir da raiz, em outro terminal):**

```bash
cd frontend
node --test
npm run lint
npm run build
```

**Integração adicional com dados simulados (Node.js 24, a partir da raiz):**

```bash
node integracao/perfil.mjs
```

Esse roteiro utiliza uma base SQLite em memória para simular operações e não representa um teste de importação MySQL. Execute com os servidores locais encerrados para evitar conflitos. O teste de navegador em `frontend/testes-navegador` é complementar e requer Playwright e Chromium, que não fazem parte dos pré-requisitos da avaliação.

## 9. Problemas comuns

| Problema | Solução |
| --- | --- |
| PowerShell informa que `npm.ps1` não pode ser executado | Use `npm.cmd` no lugar de `npm` ou abra o Prompt de Comando. Não é necessário desabilitar a proteção do PowerShell. |
| `(Test-Path foi inesperado neste momento)` | Você está no CMD tentando executar PowerShell. Escolha o comando CMD da seção 4.1. |
| `npm audit` aponta vulnerabilidades | A instalação pode ter concluído mesmo com avisos. Execute `npm audit` para examinar as dependências afetadas; planeje correção e regressão. Não execute `npm audit fix --force` sem revisar impactos. |
| `npm ci` falha ao baixar pacotes | Verifique a conexão com a internet e o acesso ao registro npm; execute novamente na pasta correta. Não apague o lockfile para contornar o erro. |
| Vite não encontrado | Execute `npm ci` na pasta frontend e aguarde a instalação terminar. |
| Erro de permissão EPERM no Windows | Pare os processos da aplicação que usam as dependências e tente novamente. Se necessário, reinicie o computador. |
| Erro de chave de autenticação | Confira se as duas chaves foram preenchidas no backend/.env. |
| Erro de conexão com MySQL | Confira se o serviço está iniciado e verifique o usuário, a senha e o nome do banco no backend/.env. |
| `ER_ACCESS_DENIED_ERROR` | Confira usuário e senha MySQL, inclusive aspas em senhas com caracteres especiais. |
| `ER_BAD_DB_ERROR` / banco desconhecido | Importe o SQL correto e confira `BANCO_NOME`. |
| Tabela ou coluna ausente | Execute `npm run verificar:banco` na pasta backend e confira se o script executou até o fim. Não recrie uma base com dados a preservar. |
| `EADDRINUSE` / porta 3000 ou 5173 ocupada | Encerre a instância antiga ou o programa que usa a porta. O proxy está configurado para 3000, e as origens/convites para 5173; preserve essas portas no roteiro local. |
| Convite profissional inválido ou expirado | Gere outro com `npm run convite:profissional -- gerar` na pasta backend e copie o link inteiro, inclusive o conteúdo após `#`. |
| E-mail ou CREFITO duplicado | Use valores fictícios diferentes dos já cadastrados. |
| Recuperação de senha não envia e-mail | Sem SMTP configurado, isso é esperado. Use as credenciais de teste que cadastrou e não dependa desse fluxo para a avaliação. |
| Frontend sem comunicação com a API | Confirme se http://localhost:3000/api/saude e http://localhost:5173/api/saude respondem e se os dois servidores estão ativos. Acesse o endereço local correto. |
| WhatsApp não abre | Confira `VITE_WHATSAPP_SUPORTE` no `frontend/.env` e reinicie o Vite após a alteração. O contato é opcional. |

## 10. Administração de contas e convites

Execute os comandos abaixo **na pasta `backend`**, após `npm ci` e configuração do `.env`. A execução utiliza a base declarada em `BANCO_NOME`. Antes de qualquer operação, confira que ela é a instalação desejada.

| Objetivo | Comando |
| --- | --- |
| Criar convite sem e-mail predefinido | `npm run convite:profissional -- gerar` |
| Criar convite vinculado | `npm run convite:profissional -- gerar professor@example.com` |
| Listar convites e seus estados/IDs | `npm run convite:profissional -- listar` |
| Revogar convite pendente | `npm run convite:profissional -- revogar 12` (substitua 12 pelo ID correto) |
| Desativar uma conta profissional | `npm run convite:profissional -- desativar-conta professor@example.com` |
| Validar banco | `npm run verificar:banco` |

A desativação impede o acesso profissional sem excluir os registros. Revogar um convite pendente não desativa contas já criadas. Confirme o destinatário e o ID antes de executar comandos que alteram dados. Não compartilhe links de convite em canais públicos; o token do convite só é exibido quando gerado.

### 10.1. Alternativa de criação manual (apenas administração/desenvolvimento)

O cadastro por convite da seção 6 é o método recomendado. Existe um script auxiliar que cria uma conta local sem passar pela interface. Se precisar utilizá-lo, acrescente temporariamente ao `backend/.env`, preenchendo sua própria senha e valores fictícios:

```dotenv
EMAIL_FISIOTERAPEUTA_INICIAL=profissional@example.com
NOME_FISIOTERAPEUTA_INICIAL=Profissional Teste
CREFITO_FISIOTERAPEUTA_INICIAL=CREFITO-7/123456-F
SENHA_FISIOTERAPEUTA_INICIAL=
```

Preencha a senha com pelo menos 12 caracteres e até 72 bytes. Não deixe a variável vazia. Execute:

```bash
npm run criar:fisioterapeuta
```

O script não substitui uma conta existente com o mesmo e-mail. Se houver conflito de CREFITO ou e-mail, utilize o fluxo adequado de acesso à conta já cadastrada. Remova a senha e os demais dados temporários do arquivo `.env` depois de criar a conta. Nunca faça commit dessas informações.

### 10.2. Recuperação administrativa local de senha profissional

Se não houver SMTP configurado e o responsável pelo servidor precisar recuperar uma conta profissional ativa em ambiente de desenvolvimento, pode usar o script auxiliar existente. Não utilize para acessar contas de terceiros sem autorização.

Preencha temporariamente apenas `EMAIL_FISIOTERAPEUTA_INICIAL` com o e-mail da conta existente e `SENHA_FISIOTERAPEUTA_INICIAL` com a nova senha (12 caracteres ou mais, até 72 bytes para compatibilidade com bcrypt). Na pasta `backend`, execute:

```bash
npm run redefinir:senha-fisioterapeuta
```

O script redefine a senha e incrementa a versão da sessão, invalidando tokens anteriores. É desabilitado quando `NODE_ENV=production`. Remova a senha temporária do `.env` logo após o uso. Em uma instalação real, adote procedimento administrativo autorizado, sem contornar o fluxo de segurança.

## 11. Configuração opcional de e-mail

**O cadastro por convite, o login, os registros e a consulta de pacientes não dependem de SMTP.** Configure SMTP apenas para funcionalidades que enviam mensagens (recuperação de senha e confirmação de novo e-mail profissional).

### 11.1. Configurar SMTP

Escolha um remetente/serviço de e-mail autorizado para o projeto. Não utilize a conta pessoal do antigo responsável como dependência da turma seguinte. Para uma conta Gmail que permita senha de app, a configuração típica é:

```dotenv
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM=
```

Preencha `SMTP_USER` com o endereço remetente existente, `SMTP_PASS` com a credencial SMTP autorizada (no Gmail, senha de app quando disponível) e `SMTP_FROM` com o remetente permitido, por exemplo `"Cuidar+ <remetente@example.com>"` usando o endereço real autorizado. A porta 587 utiliza STARTTLS no código; `SMTP_SECURE=false` não significa que o sistema deva desabilitar TLS.

Se utilizar Gmail, a senha de app depende da verificação em duas etapas e das políticas da conta. Contas institucionais podem impedir essa opção; nesse caso, peça ao administrador um serviço aprovado ou mantenha SMTP desabilitado. Consulte [Google — Senhas de app](https://support.google.com/accounts/answer/185833?hl=pt-BR). Nunca utilize a senha principal da conta Google nem publique credenciais SMTP.

Reinicie o backend após mudanças. Para teste de envio, use exclusivamente uma caixa postal de teste que possa receber mensagens e confira a caixa de spam.

### 11.2. Links de recuperação e confirmação

- A solicitação de recuperação responde genericamente por segurança. Uma mensagem de sucesso na interface não comprova que o e-mail chegou.
- O link de recuperação usa a origem pública do frontend e expira em 30 minutos. A troca de e-mail profissional ocorre mediante um código enviado ao novo endereço, com validade limitada.
- Com `ORIGEM_PUBLICA_FRONTEND=http://localhost:5173`, o destinatário precisará abrir o link no próprio computador servidor. Para usuários remotos, configure a origem HTTPS da seção 12.
- Sem SMTP, não dependa de alterações de e-mail nem de recuperação por mensagem para avaliar a instalação. Para uma conta profissional de teste, veja a recuperação administrativa da seção 10.2.

## 12. Acesso remoto com Cloudflare Tunnel (gratuito e opcional)

Conclua o funcionamento local (seções 1 a 6) antes de tentar publicar o sistema. O **Quick Tunnel** oferece endereço HTTPS temporário sem contratar hospedagem, comprar domínio ou criar conta Cloudflare. Para desenvolvimento e demonstrações acadêmicas com dados fictícios, este é o procedimento recomendado. Não tem garantia de disponibilidade e não é uma implantação de produção.

```text
Professor / integrantes (navegador no PC ou celular)
                        |
                       HTTPS
                        |
                Cloudflare Quick Tunnel
                        |
        Computador responsável pelo servidor
        Frontend :5173 -> Backend :3000 -> MySQL :3306
```

> [!IMPORTANT]
> Apenas a máquina servidora precisa manter MySQL, backend, frontend e cloudflared em execução. Todos usam a mesma base. Se a máquina suspender, desligar ou perder a conexão, o acesso pode parar. Não exponha as portas 3000 ou 3306 diretamente na internet. O túnel aponta exclusivamente para o frontend (5173).

### 12.1. Instalar cloudflared no computador servidor

**Windows — CMD ou PowerShell:** se tiver Winget, execute:

```bash
winget install --id Cloudflare.cloudflared --exact
```

Alternativamente, acesse [Downloads oficiais](https://developers.cloudflare.com/tunnel/downloads/), escolha o executável Windows apropriado (amd64 para computadores x64 comuns), baixe e renomeie-o para `cloudflared.exe`. Abra um terminal na pasta onde salvou o executável.

**Linux (Ubuntu/Debian):** na mesma página oficial, siga o método recomendado da distribuição ou baixe o pacote DEB correspondente à arquitetura (por exemplo, amd64). Se baixou o pacote manualmente, entre na pasta Downloads e execute, substituindo pelo nome real do arquivo:

```bash
sudo apt install ./cloudflared-linux-amd64.deb
```

**macOS:** caso já utilize Homebrew, `brew install cloudflared`. Consulte os downloads oficiais para outras arquiteturas.

Feche e reabra o terminal/IDE se o executável recém-instalado ainda não estiver no PATH. Confirme:

```bash
cloudflared --version
```

Se baixou manualmente o EXE e ele estiver na pasta atual, no CMD use `cloudflared.exe --version`; no PowerShell use `.\cloudflared.exe --version`. Nos comandos seguintes, use o mesmo prefixo quando necessário.

> [!TIP]
> Não é necessário usar `cloudflared tunnel login` ou criar uma configuração YAML para um Quick Tunnel.

### 12.2. Terminal 4 — Iniciar o túnel

Confira se estas duas URLs locais funcionam no navegador do servidor:

- http://localhost:5173
- http://localhost:5173/api/saude (deve retornar JSON de conexão com o banco)

Abra o **Terminal 4** (ou um novo terminal se já fechou o 3); os Terminais 1 e 2 devem continuar abertos.

| Terminal | Serviço |
| --- | --- |
| 1 | Backend: npm start |
| 2 | Frontend: npm run dev |
| 3 | Convites/atividades administrativas (pode ser fechado) |
| 4 | Cloudflare: mantenha em execução |

Execute:

```bash
cloudflared tunnel --url http://localhost:5173
```

Se houver problema na resolução de localhost, tente `http://127.0.0.1:5173` após conferir que o Vite responde nesse endereço.

Aguarde a mensagem informando a criação do túnel e copie o endereço HTTPS gerado, terminado em `.trycloudflare.com`. Exemplo de execução real durante a homologação:

![Terminal Cloudflare com o endereço público gerado destacado](docs/imagens/cloudflare-tunel.webp)

*Figura 1 — endereço temporário gerado no teste. Use exclusivamente o endereço exibido no seu próprio terminal; o endereço da figura não é um endereço permanente do projeto.*

> [!NOTE]
> A mensagem `Cannot determine default configuration path` não significa, por si só, que um Quick Tunnel falhou. Confira se a URL foi gerada e se o túnel registrou uma conexão funcional. Pode levar alguns instantes para o endereço abrir.

Por padrão, qualquer pessoa com a URL pode alcançar a aplicação. Use dados fictícios, não compartilhe o link publicamente e encerre o túnel quando terminar. Se desejar restringir o acesso externo a participantes autorizados, versões atuais de cloudflared suportam autenticação por e-mail (veja a [documentação oficial de Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)):

```bash
cloudflared tunnel --url http://localhost:5173 --allowed-mail professor@example.com
```

Substitua pelo e-mail autorizado real. Essa autenticação é adicional, independente do login do Cuidar+ e de seu SMTP.

### 12.3. Alterar o .env do backend

Abra `backend/.env` na IDE ou editor. Substitua somente as duas origens abaixo pelo endereço que acabou de receber. O exemplo é fictício:

```dotenv
PORTA=3000
ORIGEM_FRONTEND=http://localhost:5173,https://cuidar-exemplo.trycloudflare.com
ORIGEM_PUBLICA_FRONTEND=https://cuidar-exemplo.trycloudflare.com
```

![Exemplo real das origens configuradas no arquivo backend .env](docs/imagens/cloudflare-env.webp)

*Figura 2 — configuração no teste real. O endereço exibido é ilustrativo para futuras instalações.*

> [!IMPORTANT]
> Mantenha o localhost na lista ORIGEM_FRONTEND, seguido de vírgula e do domínio HTTPS real. Em ORIGEM_PUBLICA_FRONTEND, coloque apenas o domínio HTTPS real. Não adicione barra final, /login, /cuidado ou token. Não altere as chaves JWT/convites, nome ou senha do banco.

A API usa `/api` na mesma origem, e o Vite encaminha as requisições ao backend. A configuração atual aceita subdomínios `.trycloudflare.com`. Não é preciso alterar o proxy, desativar allowedHosts ou criar variável VITE para a URL da API. A variável frontend VITE_ORIGEM_PUBLICA (quando utilizada) é apenas para a prévia social dos links.

### 12.4. Reiniciar o backend e testar

Salve o .env. Volte ao Terminal 1, pressione Ctrl+C uma vez e execute novamente:

```bash
npm start
```

Não feche o frontend nem o Cloudflare. Aguarde a mensagem de que a API está disponível. Abra em um navegador o endereço HTTPS gerado e depois o mesmo endereço acrescido de `/api/saude`, que deverá retornar:

```json
{"ok":true,"banco":"conectado"}
```

Para validar de verdade o acesso remoto, teste em outro computador ou celular usando dados móveis. Entre com uma conta de teste e confirme a comunicação com a API. Contas existentes continuam válidas; não recrie os usuários.

Se precisar gerar um novo convite profissional para acesso remoto, no Terminal 3 (na raiz do projeto) execute:

```bash
cd backend
npm run convite:profissional -- gerar
```

Confirme que o link começa pelo domínio HTTPS atual. Os convites domiciliares também devem usar o domínio público configurado.

### 12.5. Encerrar e iniciar novamente

Quando encerrar o Quick Tunnel com Ctrl+C, o acesso remoto será interrompido. Ao criar outro, o endereço poderá mudar. Gere o novo túnel, atualize as duas origens no backend/.env e reinicie a API. Não recrie o banco, contas nem segredos. Refaça os links a compartilhar com o domínio vigente. Sessões do navegador e PWA podem precisar de novo login/instalação quando a origem mudar.

Para retornar ao modo local, ajuste ambas as origens para `http://localhost:5173` e reinicie o backend. A aplicação local não depende do Cloudflare.

### 12.6. O que fazer se o Cloudflare não funcionar

**1. Teste primeiro o sistema local.** Abra http://localhost:5173 e http://localhost:3000/api/saude. Se falharem, corrija frontend/backend/MySQL antes de investigar o túnel. Verifique também http://localhost:5173/api/saude para isolar problemas de proxy.

**2. Confira o executável.** Execute `cloudflared --version`. Se não for reconhecido, reabra o terminal após instalar ou use o executável na pasta atual conforme a seção 12.1.

**3. Confira o endereço e o estado do túnel.** O terminal deve permanecer aberto. Copie a URL mais recente, não o link de outro integrante ou da imagem.

| Sintoma ou erro | Causa/ação recomendada |
| --- | --- |
| cloudflared não é reconhecido | Instale, reabra o terminal ou use o executável pelo caminho correto. |
| Can't determine default configuration path | Mensagem informativa possível no Quick Tunnel; confira se a URL foi gerada e a conexão registrada. Se existir configuração antiga incompatível, mantenha seu backup e consulte a documentação antes de alterá-la. |
| Unauthorized: Tunnel not found | Encerre a tentativa antiga, confira se está usando Quick Tunnel e execute novamente. Utilize somente a nova URL. |
| ERR_NAME_NOT_RESOLVED / DNS_PROBE_FINISHED_NXDOMAIN | Confira o domínio exato, aguarde a criação propagar e verifique DNS/conexão. Link antigo pode ter expirado. |
| 1033 / tunnel desconectado | O conector não está conectado à Cloudflare. Confira o Terminal 4, rede e estado do computador; recrie o túnel se necessário. |
| 502 Bad Gateway / Unable to reach origin | O túnel não alcança o Vite. Teste localhost:5173, confirme que o Terminal 2 está aberto e use a porta correta. |
| Host bloqueado pelo Vite | Confirme que o domínio termina em .trycloudflare.com e que está usando a configuração do projeto. Não desabilite a proteção de hosts. |
| Página abre, mas login/API não funciona | Teste /api/saude local e remoto, confira o backend, a lista ORIGEM_FRONTEND e reinicie a API após editar .env. |
| Convite continua apontando para localhost ou link antigo | Corrija ORIGEM_PUBLICA_FRONTEND, salve, reinicie e gere um convite/link com o domínio vigente. |
| Timeout, falha DNS ou QUIC | Faça os diagnósticos de rede abaixo. Se precisar, tente HTTP/2 conforme instruções e política da rede. |
| 429 ou indisponibilidade temporária | Quick Tunnel tem limites, sem garantia de disponibilidade. Reduza a carga, aguarde ou retorne ao modo local. |

### 12.7. Diagnóstico de rede (quando nem o túnel conecta)

O Cloudflare depende de resolução DNS e conexão **de saída** à sua rede, incluindo a porta 7844 TCP/UDP. Não abra portas de entrada no roteador para corrigir isso.

**Windows — CMD:**

```cmd
nslookup region1.v2.argotunnel.com
nslookup region2.v2.argotunnel.com
curl.exe http://localhost:5173/api/saude
powershell -NoProfile -Command "Test-NetConnection region1.v2.argotunnel.com -Port 7844"
```

**Windows — PowerShell:**

```powershell
nslookup region1.v2.argotunnel.com
nslookup region2.v2.argotunnel.com
curl.exe http://localhost:5173/api/saude
Test-NetConnection region1.v2.argotunnel.com -Port 7844
```

**Linux/macOS — Bash** (utilitários nslookup, curl e nc, quando instalados):

```bash
nslookup region1.v2.argotunnel.com
nslookup region2.v2.argotunnel.com
curl http://localhost:5173/api/saude
nc -vz region1.v2.argotunnel.com 7844
```

Se o DNS falhar, confira internet, DNS do sistema e restrições da rede. Se o teste TCP falhar, o firewall/rede pode bloquear conexões de saída. TCP bem-sucedido não comprova que UDP funciona. Se os logs indicarem falha QUIC/UDP, pare o túnel e, em uma rede que permita Cloudflare, tente:

```bash
cloudflared tunnel --protocol http2 --url http://localhost:5173
```

O comando usa HTTP/2 sobre TCP, não exige compra de plano e não corrige falhas de DNS nem bloqueio total da porta 7844. Se gerar uma nova URL, atualize as origens como explicado anteriormente.

> [!WARNING]
> Em rede do IFBA ou de outra organização, não desative firewall, antivírus ou filtros de segurança para contornar bloqueios. Solicite orientação ao administrador da rede. Se for recriar o ambiente, teste o modo local primeiro; não apague o banco.

Para problemas persistentes, preserve os logs sem chaves, senhas, convites ou informações de pacientes. Consulte [Diagnóstico de túneis](https://developers.cloudflare.com/cloudflare-one/troubleshooting/tunnel/), [Conectividade de saída](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/troubleshoot-tunnels/connectivity-prechecks/) e [Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/). A avaliação local permanece possível sem túnel.

### 12.8. Sobre endereço permanente

A modalidade recomendada nesta entrega é o Quick Tunnel gratuito. Um túnel nomeado com domínio próprio pode ser avaliado futuramente, mas não é requisito; domínio pode ter custo. Para uso clínico real ou permanente, o novo grupo deverá planejar infraestrutura apropriada, controles de acesso, privacidade, monitoramento, publicação do build em servidor adequado e backups. Não considere o servidor Vite de desenvolvimento uma solução de produção.

## 13. Backup e continuidade entre semestres

### 13.1. O que deve ser preservado

- Banco utilizado por professor/equipe, com contas, pacientes, rotinas, históricos e auditorias.
- Arquivos locais de configuração `.env` (segredos sob guarda do administrador, não no Git).
- Versão do código e commit Git correspondente à estrutura do banco.
- Controle autorizado do domínio/túnel, se houver.
- Configurações do remetente SMTP e do contato de suporte, quando utilizados.

**Não repita a instalação de banco a cada vez que executar o sistema.** A atualização do GitHub não atualiza automaticamente o MySQL.

### 13.2. Backup via MySQL Workbench

1. Conecte-se ao servidor e identifique o banco pelo nome real definido no `.env`.
2. Em **Server > Data Export**, selecione exclusivamente esse esquema e suas tabelas. Exporte estrutura e dados, incluindo objetos adicionais (views/triggers e, se presentes, rotinas/eventos). Prefira arquivo SQL em local protegido.
3. Confirme a conclusão e preserve uma cópia em armazenamento autorizado separado da pasta do repositório.
4. Teste a recuperação em outra base/instância isolada antes de depender do backup. Inspecione o SQL exportado procurando `DROP`, `CREATE DATABASE` e `USE`: não importe diretamente sobre a base em uso.

Alternativa com o utilitário MySQL disponível no PATH, na pasta onde deseja criar o arquivo (substitua o usuário e banco se forem diferentes):

```bash
mysqldump -h localhost -P 3306 -u root -p --single-transaction --routines --triggers --events --no-tablespaces --result-file=cuidar_plus_backup.sql cuidar_plus
```

A senha será solicitada; não a inclua no comando. Use um usuário autorizado para exportar todos os objetos. Em caso de erro, não considere o backup concluído. Não envie backups a repositórios públicos, e-mail ou grupos informais.

### 13.3. Atualizar o código e conservar a base

Antes de atualizar, faça backup do banco e confira o status Git. Não use `git reset --hard` ou exclusão de arquivos para contornar alterações locais.

Em uma cópia de manutenção limpa e na branch principal:

```bash
git status
git switch main
git pull --ff-only origin main
```

Se surgirem conflitos, pare e resolva por revisão de código. Depois de atualizar, instale as dependências nas duas pastas, valide o banco via `npm run verificar:banco` e execute os testes. Se o novo código exigir alteração no esquema, o novo grupo deve preparar os scripts incrementais necessários, testá-los numa cópia e somente depois aplicá-los à base autorizada com backup. Não rode `cuida_mais.sql` e não importe `instalacao_limpa.sql` sobre a base em uso.

Para devolver alterações ao repositório, crie uma branch de trabalho, faça commits apenas dos arquivos necessários e abra Pull Request conforme as regras do projeto. Nunca versione `.env`, chaves, dumps, convites, senhas ou dados de pacientes.

### 13.4. Transferir para outro computador servidor

Se o servidor mudar de máquina, instale os pré-requisitos e clone a versão correta na máquina nova. Restaure um backup verificado em uma base isolada, preserve as chaves necessárias em transferência protegida, ajuste as credenciais locais de banco e a origem pública e execute a verificação da estrutura. Teste os vínculos, registros e login antes de desativar o servidor anterior. Não execute os dois servidores sobre a mesma base sem planejar a operação simultânea.

Se suspeitar de exposição das chaves, revogue/rotacione as credenciais de forma coordenada: trocar JWT pode invalidar sessões e trocar a chave de convites pode inutilizar links pendentes. Proteja também as credenciais do SMTP e do túnel.

## 14. Referência técnica e manutenção

### 14.1. Comandos por pasta

| Local de execução | Comando | Finalidade |
| --- | --- | --- |
| Raiz | `git status` | Conferir versão/alterações |
| Backend | `npm ci` | Instalar dependências do lockfile |
| Backend | `npm run verificar:banco` | Validar estrutura do MySQL |
| Backend | `npm start` | Iniciar API |
| Backend | `npm run dev` | API com recarga ao editar |
| Backend | `npm test` | Testes automatizados |
| Backend | `npm run convite:profissional -- gerar` | Gerar link de cadastro |
| Frontend | `npm ci` | Instalar dependências |
| Frontend | `npm run dev` | Iniciar a interface |
| Frontend | `node --test` | Testes automatizados |
| Frontend | `npm run lint` | Checagem de código |
| Frontend | `npm run build` | Gerar build em dist/ |
| Frontend | `npm run preview` | Conferir o build na porta 5173 |
| Raiz | `node integracao/perfil.mjs` | Integração com base simulada |
| Terminal do servidor | `cloudflared tunnel --url http://127.0.0.1:5173` | Acesso remoto temporário |

### 14.2. Variáveis essenciais

| Variável | Arquivo | Finalidade |
| --- | --- | --- |
| PORTA | backend/.env | Porta HTTP da API (3000) |
| BANCO_HOST / BANCO_PORTA | backend/.env | Host e porta MySQL (localhost:3306) |
| BANCO_USUARIO / BANCO_SENHA | backend/.env | Credenciais do usuário MySQL |
| BANCO_NOME | backend/.env | Nome da base que será utilizada |
| SEGREDO_JWT | backend/.env | Chave aleatória de assinatura JWT |
| SEGREDO_CONVITES | backend/.env | Chave de proteção dos convites |
| ORIGEM_FRONTEND | backend/.env | Origens permitidas |
| ORIGEM_PUBLICA_FRONTEND | backend/.env | Endereço utilizado em links |
| SMTP_* | backend/.env | Configuração opcional do remetente |
| *_FISIOTERAPEUTA_INICIAL | backend/.env | Campos temporários para scripts administrativos (seção 10) |
| VITE_WHATSAPP_SUPORTE | frontend/.env | Destino de suporte, informação pública |
| VITE_ORIGEM_PUBLICA | frontend/.env | Origem opcional da imagem de prévia |
| VITE_REVISAO / VITE_AMBIENTE | frontend/.env | Metadados opcionais do rodapé |

A configuração do frontend é pública quando incorporada ao build. Não utilize variáveis VITE_ para guardar credenciais privadas.

### 14.3. Rotas e organização do código

O frontend usa as rotas principais `/login`, `/dashboard`, `/acompanhamento`, `/acompanhamento-clinico`, `/perfil`, `/cadastro-profissional`, `/cuidado`, `/cuidado/ativar` e `/recuperar-senha`.

| Área do backend | Grupos de endpoints |
| --- | --- |
| Saúde | GET /api/saude |
| Autenticação | /api/login, /api/eu |
| Cadastro profissional | /api/convites-profissionais/validar, /api/convites-profissionais/cadastrar |
| Pacientes | /api/pacientes |
| Painel | /api/dashboard |
| Rotinas e catálogo | /api/rotinas |
| Acompanhamento clínico | /api/acompanhamento-clinico |
| Identificação de cuidadores | /api/identificacoes |
| Perfis | /api/perfil |
| Rede domiciliar | /api/cuidado e operações vinculadas a /api/pacientes |
| Recuperação | /api/recuperacao |

Os grupos representam prefixos de rotas; alguns exigem ID de paciente, parâmetros, autenticação ou permissão. Não se trata de uma especificação OpenAPI. Consulte `backend/src/rotas/` e os respectivos serviços para métodos, contratos e regras.

Arquivos de referência:

- `backend/server.js`: composição da API, rotas e inicialização.
- `backend/src/banco/`: conexão e verificação da estrutura.
- `backend/src/intermediarios/`: autenticação e autorização.
- `backend/src/services/`: lógica dos serviços.
- `frontend/src/paginas/` e `frontend/src/componentes/`: interface.
- `frontend/src/servicos/api.js`: comunicação com a API.
- `frontend/src/suporte/`: central de suporte.
- `frontend/vite.config.js`: portas, proxy e hosts de homologação.

## 15. Checklist de entrega ao próximo grupo

- [ ] Confirmar que o código está na revisão correta e que o novo responsável tem acesso ao repositório.
- [ ] Definir a máquina que ficará ligada como servidor da equipe.
- [ ] Confirmar onde está a base autorizada, executar backup e guardar os segredos de forma protegida.
- [ ] Validar `npm ci`, banco, API, frontend e fluxo de convite.
- [ ] Criar conta profissional própria para o professor ou novo responsável, sem compartilhar credenciais da equipe anterior.
- [ ] Testar cadastro, rotina, equipe de cuidadores, check-in e acompanhamento integralmente com dados fictícios.
- [ ] Se houver acesso remoto, conferir URL HTTPS, autorização de acesso, convites e comportamento após reinício.
- [ ] Decidir se SMTP será necessário. Caso seja, utilizar remetente próprio da equipe autorizada.
- [ ] Atualizar o número do suporte para a equipe responsável, se necessário.
- [ ] Executar regressões antes de integrar novas alterações; registrar pendências e tarefas no Jira/gestão adotada no novo semestre.
- [ ] Não executar scripts de recriação em bancos existentes.

**Estado da documentação (25/12/2026):** instalação local e acesso pelo Quick Tunnel validados pelo responsável pelo projeto durante a leitura do README. O verificador confirmou 33 tabelas e 2 views; a API iniciou na porta 3000. O fluxo foi reportado como funcionando. A instalação notificou 4 vulnerabilidades npm (2 moderadas e 2 altas), que devem ser investigadas. Os resultados de testes automatizados obtidos na revisão anterior eram anteriores à retirada das migrações; não certificam a nova main. Os testes dependentes dos arquivos retirados precisam de manutenção. SMTP e cada novo ambiente de uso devem ser validados separadamente.

---

**Cuidar+ — Projeto acadêmico (MVP)**

O sistema auxilia o acompanhamento fisioterapêutico e não substitui a avaliação profissional nem constitui um serviço de emergência. Utilize dados fictícios para a demonstração acadêmica.
