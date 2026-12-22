# Atualização incremental MVP

Faça backup do banco e dos arquivos antes de substituir. Execute apenas migracao_seguranca_mvp.sql no banco existente, após conferir SHOW INDEX FROM pacientes. O SQL consolidado é destrutivo e apenas para desenvolvimento. A instalação limpa é apenas para banco novo, sem catálogo inicial.

Reinicie backend e recompile frontend. As duas APIs usam mesma origem, inclusive com .env antigo. Continue atualizando ORIGEM_PUBLICA_FRONTEND para links de convite; não é mais necessário recompilar por mudança de URL.

Limites em memória por processo: 60 logins e 120 operações públicas de convite por 15 minutos por IP observado pelo Express. Atrás do proxy, o IP pode ser compartilhado por todos; adequado apenas para avaliação pequena, não produção. Não confiar cegamente em X-Forwarded-For.

Senhas acima de 72 bytes são recusadas no login; contas antigas que usavam senhas maiores precisam redefinir a senha. JWT e armazenamento atual mantidos; migração de sessões, CSP, auditoria de dependências, automação de processos e backup ainda pendentes. Use apenas dados fictícios.

Teste cadastro do mesmo e-mail de paciente em duas contas, rejeição dentro da mesma conta, login profissional e domiciliar, convites, paciente inativo e acesso pelo túnel.
