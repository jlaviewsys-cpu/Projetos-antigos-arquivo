-- =====================================================================
-- 0029_r44_vaga_requisitos_atribuicoes.sql — melhoria no R44
-- (recrutamento e seleção), pedida pelo Nilton ao testar: separar a
-- descrição única da vaga em "requisitos" e "atribuições" — mais
-- adequado a um processo seletivo de verdade. O edital não exigia um
-- formato específico; foi uma simplificação minha na primeira versão.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

alter table vaga add column if not exists requisitos text;
alter table vaga add column if not exists atribuicoes text;

update vaga set requisitos = coalesce(requisitos, descricao, ''), atribuicoes = coalesce(atribuicoes, '')
where requisitos is null or atribuicoes is null;

alter table vaga alter column requisitos set not null;
alter table vaga alter column atribuicoes set not null;
alter table vaga drop column if exists descricao;
