-- =====================================================================
-- 0042_nx1_usuarios_demonstracao.sql
--
-- Regra NX-1 R10 — "auditoria sem usuário identificado não vale como
-- controle". Hoje o audit_log grava `ator_id: null` em 27 pontos do
-- código, porque o sistema ainda não tem autenticação real (R35/SSO
-- está em backlog, depende de um IdP externo que ainda não existe).
--
-- Enquanto o login real não chega, o seletor de perfil do header
-- (ADMIN/RH/FINANCEIRO/AUDITOR/RESTRITO — ver R32/R33) passa a resolver
-- para um usuário concreto da tabela `usuario`. Assim a trilha de
-- auditoria deixa de ter ator nulo e passa a nomear quem agiu.
--
-- ISTO É ANDAIME DE FASE 1, e está marcado como tal:
--   - `provedor_id` recebe o prefixo 'demo:' — fácil de listar e limpar;
--   - na FASE 2, o Keycloak vira a fonte dos usuários e basta repopular
--     `provedor_id` com o id real do IdP (é exatamente para isso que a
--     coluna existe — R5).
--
-- Não conflita com a cláusula 5.5 do edital: ela proíbe resultado de
-- NEGÓCIO pré-alimentado (folha calculada, saldo, parecer). Usuário é
-- configuração do sistema, não resultado apurado.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

-- Um usuário por papel de acesso, para o tenant da demonstração.
-- `on conflict do nothing` mantém a migration idempotente.
insert into usuario (tenant_id, provedor_id, nome, email, perfil)
select t.id, v.provedor_id, v.nome, v.email, v.perfil::perfil_acesso
  from (select id from tenant order by criado_em limit 1) t
  cross join (values
    ('demo:ADMIN',      'Administrador (demonstração)',   'admin@demo.local',      'FULL'),
    ('demo:RH',         'Recursos Humanos (demonstração)', 'rh@demo.local',        'LIMITED'),
    ('demo:FINANCEIRO', 'Financeiro (demonstração)',      'financeiro@demo.local', 'LIMITED'),
    ('demo:AUDITOR',    'Auditor (demonstração)',         'auditor@demo.local',    'VIEWER'),
    ('demo:RESTRITO',   'Perfil restrito (demonstração)', 'restrito@demo.local',   'VIEWER')
  ) as v(provedor_id, nome, email, perfil)
 on conflict (provedor_id) do nothing;

comment on table usuario is
  'NX-1 R5/R10: usuários do sistema. provedor_id com prefixo "demo:" são andaime da Fase 1 — na Fase 2 o Keycloak vira a fonte e essa coluna recebe o id real do IdP.';
