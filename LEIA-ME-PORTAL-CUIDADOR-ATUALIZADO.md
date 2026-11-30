# Cuidar+ — Atualização do portal do cuidador

## Instalação

Esta atualização incremental foi preparada sobre `CuidarPlus_Atualizado.zip`, com as atualizações de cadastro profissional e convites com e-mail opcional aplicadas. Extraia o ZIP na raiz do projeto `cuidar-plus`, mantendo a estrutura de pastas e substituindo somente os arquivos presentes nele. Não há alteração de banco de dados, configuração `.env`, dependências, rotas profissionais ou convites profissionais.

Com backend, frontend e ngrok ativos, abra `/cuidado` e entre com uma conta domiciliar existente ou use um convite válido. Se o Vite não recarregar automaticamente, reinicie apenas o frontend. Para a versão compilada, execute `npm run build` e reinicie o preview. O portal mantém o mesmo endereço e os mesmos endpoints.

## Alterações

- Início responsivo, com identificação do paciente e papel do usuário, resumo de registros do dia, primeiro horário de medicamento sem registro, atalhos para as seis áreas e botão de atualização manual.
- Ícones SVG locais, sem depender da fonte remota de ícones. Controles grandes, contraste e foco visível. O layout permite rolagem vertical no celular.
- Medicamentos e histórico aparecem conforme as permissões do vínculo; relatos e alterações exigem autorização de registro. O backend continua responsável pela autorização real.
- Check-in mantém as marcações e o rascunho de dor/observações em memória, separados por data, paciente e rotina. Ao mudar de dia ou sessão, os rascunhos são descartados. Não são persistidos no armazenamento do navegador.
- Ao trocar de paciente, os relatos ainda não enviados são descartados após confirmação quando há descrição preenchida. Respostas atrasadas de histórico não são exibidas para outro paciente.
- Confere a data do servidor antes de enviar novos check-ins ou registros de medicamento. Se o dia mudou, atualiza a rotina e pede revisão.
- Não confunde falha de conexão inicial com ausência de pacientes vinculados. Mantém a atualização periódica do início e a sessão domiciliar existente.
- O progresso é a proporção de registros enviados, não a adesão ao tratamento. Uma resposta de medicamento não administrado ou exercício não realizado é um registro, não um tratamento realizado.

## Verificação local sugerida

1. Entre como cuidador em `/cuidado` no celular. Verifique nome do paciente, atalhos, horários e progresso.
2. Registre um medicamento e confira a atualização. Marque exercícios, preencha dor e observações e envie o check-in. Verifique o histórico.
3. Envie uma ocorrência fictícia e confira no painel profissional. Corrija um registro próprio e verifique a auditoria.
4. Se houver dois pacientes ou rotinas, alterne entre eles antes de enviar o check-in; confirme que a dor e as observações não migram entre os pacientes/rotinas.
5. Teste um vínculo sem permissão de medicamentos ou histórico, e outro somente para consulta. Confira se o servidor também rejeita operações não autorizadas.
6. Feche e reabra o portal sem usar Sair. Teste a sessão persistente e a instalação PWA em HTTPS. A instalação depende do navegador.
7. Execute `npm run build` na pasta frontend e `npm test` na pasta backend.

## Validação realizada e limites

- 66 testes Node passaram na cópia de referência, incluindo quatro testes novos do resumo e das chaves de rascunho. Parte da suíte verifica estrutura do código, não execução real da API.
- Os seis módulos JS/JSX alterados passaram na análise de sintaxe/transpilação TypeScript. O CSS foi analisado sem erros de parsing.
- O componente de início foi renderizado isoladamente no Chromium com dados fictícios, usando React disponível no ambiente e um componente de instalação simulado. Foram testadas larguras de 320, 390 e 1440 pixels, sem rolagem horizontal, e os callbacks de Medicamentos e Atualizar. Não é um teste integrado do portal.
- A compilação completa com Vite/React do projeto e a integração com o MySQL real não foram executadas neste ambiente, que não possui as dependências npm do projeto. Valide no notebook antes de disponibilizar.
- O portal de paciente e cuidador continua compartilhando a mesma base de interface, distinguindo o papel do vínculo. Não foi criado um cadastro público de cuidadores nem um painel separado que duplique os registros.
- Relatos não são notificações de emergência nem garantem resposta imediata. Use dados fictícios durante a avaliação; antes de atendimento real, revise segurança, privacidade e critérios clínicos com a equipe.
