# Cuidar+ — Cuidado além da clínica

Sistema de acompanhamento fisioterapêutico domiciliar que aproxima o fisioterapeuta, o paciente e sua rede de cuidado. Permite organizar rotinas de reabilitação, registrar atividades realizadas em casa e acompanhar a evolução do paciente.

**Instituição:** IFBA — Campus Vitória da Conquista  
**Curso:** Bacharelado em Sistemas de Informação — ACEX II  
**Professor:** Cláudio Rodolfo Sousa de Oliveira  
**Equipe:** Osmir Meira, Sérgio Emilio, Luis Felipe, Sávio Neri, Filipe Alves e Lucas Oliveira.

- [GitHub do projeto](https://github.com/SmithSk42/cuidar-plus)
- [Gestão das atividades no Jira](https://ifba-team-acexii.atlassian.net/jira/software/projects/CUIDAR/list)

## Tecnologias

- **Frontend:** React, Vite e Tailwind CSS.
- **Backend:** Node.js, Express e API REST.
- **Banco de dados:** MySQL 8.
- **Autenticação:** JWT e controle de permissões no backend.

## Estrutura do projeto

```text
cuidar-plus/
├── backend/     # API, regras de negócio e testes
├── frontend/    # Painel profissional e portal domiciliar
├── database/    # Scripts SQL
└── README.md
```

## 1. Pré-requisitos

Instale:

- [Node.js](https://nodejs.org/) — versão 24 LTS recomendada (inclui npm).
- [MySQL Server](https://dev.mysql.com/downloads/mysql/) — versão 8.0.16 ou superior da série 8.
- [MySQL Workbench](https://dev.mysql.com/downloads/workbench/) — recomendado para importar o SQL.
- [Git](https://git-scm.com/) — para baixar o repositório.

Mantenha o serviço MySQL em execução.

## 2. Baixar o projeto

Abra um terminal na pasta em que deseja salvar o sistema:

```bash
git clone https://github.com/SmithSk42/cuidar-plus.git
cd cuidar-plus
```

Se baixou o ZIP pelo GitHub, extraia-o e abra o terminal na pasta que contém `backend`, `frontend` e `database`.

## 3. Configurar o banco de dados

Para uma instalação nova:

1. Abra o MySQL Workbench e conecte-se ao servidor local.
2. Selecione **File > Open SQL Script**.
3. Abra o arquivo [database/instalacao_limpa.sql](database/instalacao_limpa.sql).
4. Execute o script completo.
5. Atualize a lista de esquemas e confira se o banco `cuidar_plus` foi criado.

O script de instalação limpa já contém a estrutura necessária para o sistema. Não é preciso executar as migrações separadamente. A base começa vazia, e os dados serão cadastrados durante o uso.

> Atenção: não execute a instalação limpa sobre uma base existente. O arquivo `database/cuida_mais.sql` recria o banco com dados fictícios e apaga registros anteriores. Para esta demonstração, utilize somente `instalacao_limpa.sql` em uma base nova.

## 4. Configurar o backend

Na raiz do projeto, copie o arquivo de exemplo.

**Windows — PowerShell:**

```powershell
if (-not (Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
```

**Linux ou macOS:**

```bash
[ -f backend/.env ] || cp backend/.env.example backend/.env
```

Gere duas chaves aleatórias executando o seguinte comando duas vezes:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Edite o arquivo `backend/.env` com os dados do seu MySQL e as duas chaves geradas:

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
```

- Em `BANCO_SENHA`, informe a senha do seu MySQL. Ajuste o usuário se não utilizar root.
- Em `SEGREDO_JWT` e `SEGREDO_CONVITES`, cole as duas chaves diferentes geradas anteriormente.
- Preserve as chaves se estiver atualizando uma instalação existente.
- Não compartilhe nem envie o arquivo `.env` ao GitHub.

A configuração de e-mail pode permanecer sem credenciais. O fluxo básico de avaliação não depende do SMTP. A recuperação de senha por e-mail e demais operações que enviam mensagens dependem de um serviço SMTP configurado separadamente e não fazem parte deste roteiro local.

## 5. Instalar e iniciar o sistema

Abra dois terminais na raiz do projeto.

### Terminal 1 — Backend

```bash
cd backend
npm ci
npm run verificar:banco
npm start
```

A API ficará disponível na porta 3000. Confira a conexão abrindo:

[http://localhost:3000/api/saude](http://localhost:3000/api/saude)

Resposta esperada:

```json
{"ok":true,"banco":"conectado"}
```

### Terminal 2 — Frontend

```bash
cd frontend
npm ci
npm run dev
```

Acesse o sistema:

**[http://localhost:5173](http://localhost:5173)**

O Vite já encaminha as requisições para a API local. Não é necessário configurar uma URL separada no frontend.

Mantenha o MySQL e os dois terminais em execução.

## 6. Criar a primeira conta de fisioterapeuta

O sistema utiliza cadastro por convite. Não existe usuário ou senha padrão na instalação limpa.

Abra outro terminal na raiz:

```bash
cd backend
npm run convite:profissional -- gerar
```

O terminal exibirá um link semelhante a:

```text
http://localhost:5173/cadastro-profissional#TOKEN_DO_CONVITE
```

1. Copie o link completo gerado pelo terminal.
2. Abra-o no navegador.
3. Informe nome completo, CREFITO, e-mail, senha e confirmação da senha.
4. Utilize uma senha de pelo menos 12 caracteres e no máximo 72 bytes.
5. Conclua o cadastro e entre com o e-mail e a senha definidos.

Para uma conta exclusivamente fictícia de teste, um exemplo de formato de registro é `CREFITO-7/123456-F`. A validação do sistema é de formato e não confirma o registro junto ao conselho profissional.

O convite é válido por 48 horas e pode ser utilizado uma única vez. Para criar outra conta profissional, gere um novo convite.

## 7. Fluxo de utilização

Utilize somente dados fictícios para a avaliação.

### 7.1. Cadastro de paciente

1. Entre no painel do fisioterapeuta.
2. Selecione a opção de cadastrar um novo paciente.
3. Preencha o nome completo, a data de nascimento e a patologia principal.
4. Salve o cadastro.

Os pacientes são vinculados ao profissional responsável, respeitando as permissões de acesso.

### 7.2. Criação da rotina

1. Selecione o paciente e abra **Nova rotina**.
2. Cadastre um exercício no catálogo, caso esteja vazio.
3. Adicione o exercício à rotina e configure séries, repetições ou tempo de execução, dias da semana e observações.
4. Defina a vigência de modo que a rotina esteja ativa no dia da demonstração.
5. Salve a rotina.

O módulo de medicamentos também está presente para organizar as informações de uma prescrição já existente. Não é necessário preenchê-lo para testar uma rotina de exercícios. O sistema não prescreve medicamentos.

### 7.3. Acesso domiciliar

1. No acompanhamento clínico do paciente, abra **Configurar acesso**.
2. Configure o acesso familiar ou a equipe de cuidadores.
3. Gere e copie o link de convite.
4. Abra o link em outra janela do navegador (por exemplo, uma janela anônima).
5. Conclua a ativação e defina a senha quando solicitado.
6. Acesse o portal domiciliar em [http://localhost:5173/cuidado](http://localhost:5173/cuidado).

Os links são disponibilizados pelo próprio sistema. Não é preciso enviar e-mails para ativá-los por esse fluxo.

### 7.4. Check-in e acompanhamento

1. Entre no portal com acesso de cuidador autorizado a registrar atividades.
2. Consulte a rotina ativa.
3. Registre o resultado dos exercícios: realizado, parcial ou não realizado.
4. Informe o nível de dor e observações fictícias.
5. Identifique o autor do relato pelo telefone. Para uma identificação nova, informe o nome completo e confirme o telefone.
6. Envie o check-in.
7. Volte ao painel profissional e confira os registros, o livro de frequência e o acompanhamento do nível de dor.

Quando o relato atende aos critérios de geração de alerta, o fisioterapeuta pode consultar a ocorrência, analisar o registro e encerrar o acompanhamento conforme o fluxo da aplicação.

O acesso familiar permite consultar as informações autorizadas. Os registros anteriores são preservados conforme as regras de versionamento e auditoria do sistema.

## 8. Acesso pela internet com Cloudflare Tunnel (opcional)

Para testar o sistema em outro computador ou celular conectado a uma rede diferente, é possível utilizar um túnel temporário do Cloudflare.

1. Instale o [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/).
2. Mantenha o MySQL, o backend e o frontend funcionando.
3. Abra um novo terminal e execute:

```bash
cloudflared tunnel --url http://127.0.0.1:5173
```

4. Copie o endereço HTTPS exibido pelo cloudflared.
5. No arquivo `backend/.env`, ajuste a origem pública, substituindo o endereço de exemplo pelo endereço real gerado:

```dotenv
ORIGEM_FRONTEND=http://localhost:5173
ORIGEM_PUBLICA_FRONTEND=https://seu-tunel.trycloudflare.com
```

6. Reinicie o backend (`Ctrl+C` e depois `npm start` na pasta backend).
7. Abra a URL pública no navegador e verifique se a aplicação carrega.
8. Gere novos convites para que os links utilizem a origem pública atual.

Não é necessário criar um túnel separado para a porta 3000: o frontend encaminha as requisições da API.

O endereço do Quick Tunnel é temporário. Se deixar de funcionar, mantenha os serviços locais ativos, gere outro túnel e atualize a origem pública. Para voltar ao teste exclusivamente local, restaure `ORIGEM_PUBLICA_FRONTEND=http://localhost:5173` e reinicie o backend.

Utilize o túnel apenas para demonstração com dados fictícios. Encerre-o ao terminar.

## 9. Testes automatizados

Com as dependências instaladas:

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

## 10. Problemas comuns

| Problema | Solução |
| --- | --- |
| Vite não encontrado | Execute `npm ci` na pasta frontend e aguarde a instalação terminar. |
| Erro de permissão EPERM no Windows | Pare os processos da aplicação que usam as dependências e tente novamente. Se necessário, reinicie o computador. |
| Erro de conexão com MySQL | Confira se o serviço está iniciado e verifique o usuário, a senha e o nome do banco no backend/.env. |
| Tabela ou coluna ausente | Execute `npm run verificar:banco` na pasta backend. Não recrie o banco se houver dados a preservar. |
| Frontend sem comunicação com a API | Confirme se http://localhost:3000/api/saude responde e se os dois servidores estão ativos. |
| Convite abre localhost em outro dispositivo | Configure a origem pública do Cloudflare e gere outro convite. |
| Domínio do Cloudflare não encontrado | Gere um novo túnel e atualize a origem pública no backend. |

---

**Cuidar+ — Projeto acadêmico (MVP)**

O sistema auxilia o acompanhamento fisioterapêutico e não substitui a avaliação profissional nem constitui um serviço de emergência. Utilize dados fictícios para a demonstração acadêmica.
