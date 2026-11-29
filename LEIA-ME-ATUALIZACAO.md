# Atualização do Cuidar+

## 1. Antes de instalar

1. Encerre os processos do frontend e backend. Faça uma cópia do projeto atual e um backup completo do banco `cuidar_plus` pelo MySQL Workbench (Data Export, incluindo dados e estrutura). Preserve seus `.env` localmente, fora do Git e de ZIPs compartilhados.
2. Extraia esta entrega em outra pasta. Substitua os arquivos de código da sua instalação ou use a pasta nova. Não copie `node_modules` antigos. Não apague o banco.
3. No Workbench, execute o arquivo inteiro `database/migracao_atualizacao.sql` no banco existente. Ele acrescenta colunas e vínculos e reclassifica/preenche alertas; não executa DROP DATABASE. O usuário do banco precisa ter permissões para alterar tabelas e criar/remover a procedure temporária. Se houver erro, pare e confira a mensagem antes de iniciar o sistema. Alterações DDL no MySQL não são integralmente reversíveis por rollback.
4. NÃO execute `cuida_mais.sql` ou `cuidar_plus_completo.sql` sobre o banco existente. São scripts de instalação inicial que podem apagar dados. Para um banco de teste novo e vazio, execute o SQL completo e depois a nova migração.

## 2. Configuração e execução no Windows

Use seu `backend/.env` local ou copie `backend/.env.example` para `backend/.env` e preencha os valores do seu MySQL. Troque a senha do usuário do MySQL e o segredo JWT que estavam no ZIP original. A troca de JWT encerra as sessões anteriores. Gere também um segredo independente para os convites, e guarde-o: mudar essa chave impede recuperar links pendentes já cifrados.

Gere dois valores diferentes, executando duas vezes:

```powershell
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Preencha `SEGREDO_JWT` e `SEGREDO_CONVITES` no `.env`. Mantenha `ORIGEM_PUBLICA_FRONTEND=https://abolishable-shroudless-doug.ngrok-free.dev` se esse continuar sendo seu domínio. No frontend, deixe `VITE_API_URL` vazia para que `/api` use o proxy. Use uma versão do Node compatível com Vite 8 (Node 22.12+ ou uma versão LTS posterior compatível).

Terminal 1, na pasta do projeto:

```powershell
cd backend
npm ci
npm run verificar:banco
npm run dev
```

Terminal 2, na pasta do projeto:

```powershell
cd frontend
npm ci
npm run dev -- --host 0.0.0.0
```

Para testar a PWA real, em vez de `npm run dev`, execute:

```powershell
npm run build
npm run preview -- --host 0.0.0.0
```

O preview usa a porta 5173 e o proxy para o backend na porta 3000. É adequado para validação, não como servidor definitivo de produção.

Terminal 3:

```powershell
ngrok http 5173 --inspect=false
```

O ngrok mantém o domínio da conta; a opção acima desativa a inspeção local de requisições. Use somente dados fictícios no túnel de teste. Para desenvolvimento exclusivamente local, o ngrok é dispensável.

## 3. Mudanças implementadas

| Item | Alteração |
| --- | --- |
| 01 | Edição completa de prescrições com versões e preservação de atividades anteriores. Se houver registro de atividade/medicação no dia, a nova versão começa a partir do dia seguinte. |
| 02 | Acesso domiciliar independente das rotinas, disponível no perfil e no acompanhamento; consultar, copiar, renovar e revogar convites. |
| 03 | Ativação simplificada por convite de dispositivo, sem exigir e-mail e senha do cuidador; acesso convencional mantido. |
| 04 | Estrutura PWA existente aproveitada, com instalação orientada e suporte ao build/preview. |
| 05 | Autorização individual de dispositivos, revogação e recuperação assistida pelo fisioterapeuta mediante novo convite. |
| 06 | Controles e instruções mais acessíveis, especialmente no acesso domiciliar. |
| 07 | Leitura de instruções dos exercícios com síntese de voz do navegador quando disponível. |
| 08 | Correções nos ícones de contato familiar e rotina prescrita. |
| 09 | Ajustes de responsividade, espaçamento e quebra de texto em telas alteradas. |
| 10 | Alertas de dor gerados também nos check-ins e correção da classificação dos relatos; acompanhamento dos pendentes. |
| 11 | Revisão dos cálculos/consultas de adesão, considerando as versões de rotina e as datas prescritas. |
| 12 | Preservação da navegação e seleção do portal, sem recarregar a página intencionalmente ao voltar. |
| 13 | Atualização parcial por consultas periódicas somente enquanto a tela está visível, e sincronização ao voltar/conectar. Sem WebSocket novo. |
| 14 | Continuidade do acesso domiciliar com sessão persistente e retorno ao portal após utilização do convite. |

### Acesso domiciliar

O convite é individual, de uso único, válido por 48 horas. Um convite novo ainda pendente pode ser copiado novamente pelo profissional; seu conteúdo é cifrado no banco e o token é validado por hash. Convites antigos armazenados apenas em hash precisam ser renovados para obter outro link. Um convite consumido não deve ativar outro dispositivo. O portal continua disponível na sessão já autorizada. A sessão simplificada tem validade de 90 dias; para dispositivo trocado, sessão expirada, limpeza de armazenamento ou perda de acesso, solicite novo convite e revogue o antigo se necessário. A autorização usa credencial da sessão armazenada no navegador, não uma identidade física do aparelho. Não use em aparelhos compartilhados ou desprotegidos. Contas antigas com e-mail e senha continuam tendo login convencional. Não há recuperação autônoma por e-mail nesta entrega.

### Alertas e atualização

Política inicial de triagem: dor 8 a 10, urgente; dor 7, atenção. Deve ser validada pelo profissional responsável. Não é monitoramento de emergência e não envia avisos com o aplicativo fechado. Alertas antigos sem vínculo com check-in não podem ser conciliados com precisão; confira eventuais registros duplicados após a migração. As telas consultam dados a intervalos de 30–60 segundos conforme a função, e ao voltar ao aplicativo, sem recarregar a página. O sistema não garante conservar formulários em edição se o próprio navegador encerrar a página. Não grava rascunhos clínicos sensíveis no armazenamento local.

## 4. Teste de aceitação antes de liberar para o grupo

Use um banco de teste e pacientes fictícios:

- Cadastrar paciente; sair após criar uma rotina, sem gerar convite; retornar ao perfil e gerar convite.
- Copiar o mesmo convite ainda válido após sair e voltar ao painel; renovar e verificar que o anterior não ativa; revogar e verificar acesso negado.
- Ativar convite no celular sem senha; fechar e abrir novamente; tocar no link já consumido no mesmo navegador; verificar que outro aparelho não consegue reutilizá-lo.
- Testar conta antiga por e-mail e senha; autorizar outro cuidador, revogar o primeiro; verificar isolamento entre pacientes e fisioterapeutas.
- Editar rotina após registrar exercício e medicação: confirmar histórico, dias, ordem, séries, repetições, duração, novas atividades e início da nova versão.
- Registrar dor 10/10 em check-in e ocorrência. Verificar painel, classificação, ordenação e resolução do alerta; testar também valores menores e indicadores de adesão com registros conhecidos.
- Abrir painel no PC e portal no celular; modificar dados e aguardar a atualização ou voltar à tela, sem F5. Testar desconexão/reconexão e retorno sem perder formulário enquanto a página permanece aberta.
- Testar Android/iOS e larguras pequenas; instalar pela opção do navegador usando build/preview e HTTPS; verificar áudio conforme disponibilidade de voz. Em alguns navegadores a PWA instalada tem armazenamento separado e pode precisar de outra ativação.

## 5. Validação e limitações

- 48 testes automatizados do backend/contratos: aprovados. O relatório acompanha a entrega. Esses testes não substituem integração com um MySQL real.
- Sintaxe do backend e 24 arquivos JS/JSX do frontend revisadas com analisadores; não equivale à compilação completa.
- O ambiente de execução não conseguiu resolver o servidor npm para instalar as dependências; não foi possível executar o build do Vite nem testar o React em navegador. A migração também não foi executada em uma instância real de MySQL aqui.
- A edição usa PUT para criar a nova versão. A rota antiga PATCH de edição simples não deve ser usada pelo frontend anterior. Atualize frontend e backend juntos. Pausa/reativação de rotina como fluxo separado não foi adicionada nesta entrega.
- É uma entrega de desenvolvimento para homologação com dados fictícios, não uma certificação de segurança ou de uso clínico. Antes de produção, revisar autenticação, armazenamento das sessões, privacidade/LGPD, critérios clínicos, backups, monitoramento, instalação em servidor e testes ponta a ponta.
