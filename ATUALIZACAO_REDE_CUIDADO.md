# Cuidar+ — rede de cuidado pós-validação

## Instalação sobre banco existente
1. Pare o servidor e faça backup do projeto e do MySQL. Preserve os arquivos .env locais.
2. Substitua os arquivos pelo conteúdo deste pacote (não apague .git, .env ou dependências locais).
3. Execute uma única vez database/migracao_rede_cuidado.sql no MySQL Workbench. A migração pressupõe o esquema anterior atualizado. Não execute cuida_mais.sql sobre dados existentes: ele apaga o banco. DDL MySQL não é transacional; se houver erro, interrompa e confira as colunas antes de repetir.
4. Em backend: npm ci; npm run verificar:banco; npm test. Em frontend: npm ci; npm run build. Reinicie os serviços normalmente.

## Uso
No perfil do paciente, Acesso domiciliar > Configurar acesso > Equipe de cuidadores. Defina e-mail exclusivo, senha (10 caracteres no mínimo, até 72 bytes) e autorização. Compartilhe em privado o endereço /cuidado e as credenciais. Configurar novamente redefine a senha e invalida sessões antigas. Revogar bloqueia a equipe. A configuração revoga antigos vínculos de cuidadores daquele paciente, mas preserva registros. Convites antigos de cuidador não podem mais ser ativados.

Para familiar: escolha Familiar, nome, e-mail e autorização; envie convite individual. Primeiro acesso define senha; convites posteriores para o mesmo e-mail são aceitos após login. Portal /familiar ou /cuidado, com seleção de pacientes e interface somente consulta. A autorização é conferida no servidor. Telefone do autor aparece mascarado no histórico domiciliar; profissional vê o número completo.

Cada envio de check-in, medicamento, ocorrência ou correção exige nome e telefone novamente. Correções preservam autor original e identificam quem corrigiu. Registros antigos sem autor individual não são preenchidos artificialmente. Mantido o modelo anterior de um check-in por rotina/dia e um registro por horário/dia, sem escalas.

## Validação pendente
Testar em MySQL real e navegador: criar equipe, login em dois dispositivos, enviar registros com autores diferentes, tentar duplicar, corrigir, redefinir senha, revogar, convidar familiar para dois pacientes, conferir bloqueio de POST/PATCH e isolamento entre pacientes. A conta compartilhada não comprova identidade individual. Usar dados fictícios no MVP.

Testes automatizados locais: 87/93 passaram; seis falhas já existiam no ZIP original (referências a arquivos SQL ausentes). O frontend não foi compilado neste ambiente: dependências npm indisponíveis no cache. Não houve teste de integração com MySQL. A tela familiar reaproveita o portal domiciliar existente, com adaptação de permissões e apresentação, não um redesign independente.
