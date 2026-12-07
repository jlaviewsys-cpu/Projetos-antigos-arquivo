-- =====================================================================
-- 0007_esocial_s1000.sql — permite rastrear o evento S-1000 (informações do
-- empregador) na mesma tabela evento_esocial. Descoberto em 19/07 (ver
-- STATUS.md): o eSocial exige S-1000 como o PRIMEIRO evento aceito por CNPJ
-- em cada ambiente — sem ele, S-2220/S-2300 são rejeitados. Nova migração
-- (não edita 0006, já rodada em produção) só para ampliar o check de `tipo`.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

alter table evento_esocial drop constraint if exists evento_esocial_tipo_check;
alter table evento_esocial add constraint evento_esocial_tipo_check
  check (tipo in ('S-1000', 'S-2220', 'S-2300'));
