-- =====================================================================
-- 0036_r14_solicitacao_beneficio.sql — R14: solicitação de benefício pelo
-- empregado. Reaproveita o portal de autoatendimento (R48): adiciona
-- 'BENEFICIO' ao tipo de solicitação — mesma segregação de funções e
-- fluxo de decisão já existentes, sem tabela nova.
-- =====================================================================

set search_path = sistema_licitacao, public, extensions;

alter table solicitacao_autoatendimento drop constraint if exists solicitacao_autoatendimento_tipo_check;
alter table solicitacao_autoatendimento add constraint solicitacao_autoatendimento_tipo_check
  check (tipo in ('FERIAS', 'DECLARACAO_VINCULO', 'ALTERACAO_DADOS', 'BENEFICIO', 'OUTRO'));
