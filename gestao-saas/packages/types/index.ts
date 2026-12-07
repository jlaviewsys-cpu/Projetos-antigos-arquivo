// =====================================================================
// packages/types — Tipos compartilhados entre backend (apps/api) e web (apps/web).
// REGRA: contratos de dados vivem AQUI. Os dois devs importam daqui, ninguém
// redefine tipo do outro lado. É isso que impede as duas metades divergirem.
// =====================================================================

// ---- Perfis (espelha o enum perfil_acesso do banco / edital 4.5) ----
export type PerfilAcesso = "FULL" | "LIMITED" | "VIEWER";

export interface Profile {
  id: string;
  tenantId: string;
  nome: string;
  email: string;
  perfil: PerfilAcesso;
  ativo: boolean;
}

export interface Tenant {
  id: string;
  nome: string;
}

// ---- Trilha de auditoria (R34) ----
export interface AuditEntry {
  id: number;
  tenantId: string;
  atorId: string | null;
  acao: "CREATE" | "UPDATE" | "DELETE" | "APPROVE";
  entidade: string;
  entidadeId: string | null;
  antes: unknown | null;
  depois: unknown | null;
  ocorridoEm: string; // ISO
}

// ---- Contrato PADRÃO de resposta da API ----
// Todo endpoint responde neste formato. Frontend sempre trata { ok, data, error }.
export type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: { codigo: string; mensagem: string } };

// ---- Contrato de um requisito da Matriz da PoC (para rastreio) ----
export interface RequisitoPoC {
  id: string; // "R01".."R42"
  area: string;
  metodo: "T" | "D" | "E";
  status: "backlog" | "em_dev" | "homologacao" | "aderente";
  dono: "nilton" | "socio" | "par";
}

// ---- Folha de pagamento (R01/R05) ----
// Contrato entre o motor (apps/api/src/folha) e a tela (apps/web/app/folha).
export type Regime = "CLT" | "ESTATUTARIO";

/** Dados do empregado necessários ao cálculo. Vêm "na hora" na PoC (cláusula 5.5). */
export interface Empregado {
  matricula: string;
  nome: string;
  salarioBase: number; // R$/mês
  regime: Regime;
  dependentes: number; // para dedução de IRRF
}

export type TipoVerba = "PROVENTO" | "DESCONTO" | "BASE" | "INFORMATIVA";

/** Uma linha do holerite. `regra` explica POR QUE o valor existe (exigência da PoC). */
export interface Verba {
  codigo: string;
  descricao: string;
  tipo: TipoVerba;
  referencia?: string; // ex.: "12h", "8%"
  valor: number;
  regra: string; // explicabilidade (R01/R05)
}

export interface Holerite {
  empregado: Empregado;
  competencia: string; // AAAA-MM
  verbas: Verba[];
  totalProventos: number;
  totalDescontos: number;
  liquido: number;
  baseINSS: number;
  baseIRRF: number;
  baseFGTS: number;
  fgtsDepositado: number; // informativo (não desconta do líquido)
  inconsistenciasPonto: string[]; // ecoa o tratamento do R05
}

// ---- Alteração salarial retroativa (R08) ----
// empregado.salario_base guarda só o valor atual — a trilha de versões
// vive em historico_salarial, gravada atomicamente junto do audit_log
// pela função Postgres alterar_salario_empregado (0009_r08_historico_salarial.sql).
export interface AlteracaoSalarial {
  historicoId: string;
  empregado: { id: string; matricula: string; nome: string };
  salarioAnterior: number;
  salarioNovo: number;
  competenciaVigencia: string; // AAAA-MM
  motivo: string;
}

/** Uma linha da trilha (histórico) de alterações salariais de um empregado. */
export interface HistoricoSalarial {
  id: string;
  empregadoId: string;
  salarioAnterior: number;
  salarioNovo: number;
  competenciaVigencia: string; // AAAA-MM
  motivo: string;
  criadoEm: string; // ISO
}

// ---- Férias + provisões financeiras (R07) ----
// provisao_ferias é um livro-razão simples (eventos ACUMULO/PAGAMENTO, cada
// um já com o saldo resultante) — não é partida dobrada completa (isso é
// escopo do R22). programacao_ferias é a escala.
export interface ProgramacaoFerias {
  id: string;
  empregado: { id: string; matricula: string; nome: string };
  dataInicio: string; // AAAA-MM-DD
  dataFim: string; // AAAA-MM-DD, calculada (dataInicio + dias - 1)
  dias: number;
  valorPago: number;
  criadoEm: string;
}

/** Devolvido pela RPC programar_ferias — os dados pro aviso de férias exibido na tela. */
export interface AvisoFerias {
  empregado: { id: string; matricula: string; nome: string };
  dataInicio: string;
  dataFim: string;
  dias: number;
  valorPago: number;
  saldoProvisaoApos: number;
}

/** Devolvido pela RPC acumular_provisao_ferias. */
export interface EventoAcumuloProvisao {
  empregado: { id: string; matricula: string; nome: string };
  competencia: string; // AAAA-MM
  valor: number;
  saldoAnterior: number;
  saldoNovo: number;
}

export interface SaldoProvisaoEmpregado {
  empregado: { id: string; matricula: string; nome: string };
  saldo: number; // provisão acumulada atual
}

/** Indicadores do dashboard de provisões (R07). */
export interface IndicadoresProvisao {
  totalProvisionado: number; // R$ — soma dos saldos atuais de todos os empregados
  quantidadeEmpregados: number;
}

// ---- Ausências e impacto no cálculo de benefícios (R11) ----
// A regra de quais tipos de ausência reduzem o benefício é parametrizável
// na API (RegraBeneficio) — não vive no banco, mesmo espírito de
// RegrasFolha (R01).
export type TipoAusencia = "INJUSTIFICADA" | "JUSTIFICADA" | "ATESTADO";

export interface Ausencia {
  id: string;
  empregadoId: string;
  data: string; // AAAA-MM-DD
  tipo: TipoAusencia;
  dias: number;
  criadoEm: string;
}

/** Regra parametrizável do benefício — mesmo espírito de RegrasFolha (R01). */
export interface RegraBeneficio {
  valorBeneficioMensal: number; // R$, valor cheio (sem faltas)
  diasUteisMes: number; // denominador da proporcionalidade
  tiposQueReduzem: TipoAusencia[]; // quais tipos de ausência descontam o benefício
}

/** Resultado do cálculo — explicabilidade obrigatória (cláusula 5.5). */
export interface ImpactoBeneficio {
  empregado: { id: string; matricula: string; nome: string };
  competencia: string; // AAAA-MM
  regra: RegraBeneficio;
  ausencias: Ausencia[]; // todas as do mês, computáveis ou não
  diasDescontados: number;
  valorPago: number;
  explicacao: string;
}

// ---- Certidão de tempo de serviço (R02) — integra com o módulo de ----
// frequência (ausência, R11): dias INJUSTIFICADA no período não contam
// para o tempo de serviço. Cada emissão é gravada (histórico imutável).
export interface CertidaoTempoServico {
  id: string;
  empregado: { id: string; matricula: string; nome: string };
  dataAdmissao: string; // AAAA-MM-DD
  dataReferencia: string; // AAAA-MM-DD
  diasCorridos: number;
  diasDescontados: number;
  diasLiquidos: number;
  tempoFormatado: string; // ex.: "3 anos, 2 meses e 10 dias"
  ausenciasConsideradas: Ausencia[]; // INJUSTIFICADA no período — explicabilidade
  criadoEm: string;
}

// ---- Liquidação integrada (R22): empenho + contábil + patrimônio ----
// Contrato entre a função Postgres liquidar_nota_fiscal (transação atômica,
// ver 0005_contabil_patrimonio.sql) e a tela /r22. Os 3 efeitos são
// consequência de UMA chamada — não há estado intermediário "parcial".
export interface Empenho {
  id: string;
  numero: string;
  fornecedor: string;
  descricao: string;
  quantidade: number; // unidades do pedido — usada no triplo check (R20)
  valorEmpenhado: number; // R$
  valorLiquidado: number; // R$ — soma das liquidações já baixadas
  saldo: number; // R$ — valorEmpenhado - valorLiquidado (calculado)
}

export interface NotaFiscal {
  id: string;
  numero: string;
  fornecedor: string;
  descricaoBem: string;
  quantidade: number; // unidades faturadas — usada no triplo check (R20)
  valor: number; // R$
  empenhoId: string;
  liquidada: boolean;
}

export type TipoPartida = "D" | "C";

/** Uma linha do lançamento contábil (partida dobrada). */
export interface PartidaContabil {
  conta: string; // "código nome", ex.: "1.2.3 Bens Móveis e Imóveis"
  tipo: TipoPartida;
  valor: number; // R$ — ΣD deve ser igual a ΣC no lançamento
}

export interface LancamentoContabil {
  id: string;
  historico: string; // explicabilidade (R22): por que este lançamento existe
  partidas: PartidaContabil[];
}

export interface BemPatrimonial {
  id: string;
  tombamento: string; // gerado: "TOMB-{ano}-{sequencial}"
  descricao: string;
  valorAquisicao: number; // R$
}

/** Resultado agregado devolvido pela transação atômica liquidar_nota_fiscal. */
export interface ResultadoLiquidacao {
  liquidacaoId: string;
  empenho: {
    id: string;
    numero: string;
    valorEmpenhado: number;
    saldoAnterior: number;
    saldoNovo: number;
  };
  lancamento: LancamentoContabil;
  bem: BemPatrimonial;
}

// ---- Dashboard de liquidações (R25): indicador macro → NF ----
// Reaproveita os dados já gravados pelo R22 — nenhuma tabela nova. Cada
// liquidação já traz consigo a NF, o empenho, o lançamento contábil e o bem
// patrimonial: essa é a trilha de drill-down exigida pelo requisito.
export interface LiquidacaoResumo {
  id: string;
  data: string; // AAAA-MM-DD
  valor: number; // R$
  notaFiscal: { id: string; numero: string; fornecedor: string; descricaoBem: string };
  empenho: { id: string; numero: string };
  lancamento: LancamentoContabil;
  bem: BemPatrimonial;
}

/** Indicadores macro do dashboard — calculados no backend (R25: sem recomputar no clique). */
export interface IndicadoresR25 {
  totalLiquidado: number; // R$ — soma de valor de todas as liquidações
  quantidadeLiquidacoes: number;
  totalPatrimonial: number; // R$ — soma de valorAquisicao dos bens incorporados
  quantidadeBens: number;
}

// ---- Conferência fiscal (R20): triplo check pedido × nota × recebimento ----
// pedido = empenho, nota = nota_fiscal, recebimento = confirmação do que
// chegou de fato. Divergência bloqueia a liquidação (ver POST /liquidar).
export interface Recebimento {
  id: string;
  notaFiscalId: string;
  quantidadeRecebida: number;
  valorRecebido: number;
  divergente: boolean;
  detalhe: string; // explica exatamente qual checagem falhou, com os números
  criadoEm: string;
}

/** Relatório de conferência fiscal — pedido × nota × recebimento lado a lado. */
export interface ResultadoConferencia {
  pedido: { numero: string; quantidade: number; valor: number };
  nota: { numero: string; quantidade: number; valor: number };
  recebimento: { quantidade: number; valor: number };
  divergenteQuantidade: boolean;
  divergenteValor: boolean;
  divergente: boolean;
  detalhe: string;
}

// ---- Gestão Financeira — cenário orçamentário e rolling forecast (R16) ----
// centro_custo agrupa o orçamento; orcamento_anual distribui o valor em
// 12 meses iguais; lancamento_realizado registra a execução mês a mês.
// O relatório (Orçado × Realizado × Previsto) é sempre recalculado com o
// índice informado na hora — nunca pré-computado (cláusula 5.5).
export interface CentroCusto {
  id: string;
  codigo: string;
  nome: string;
}

export interface OrcamentoAnual {
  id: string;
  centroCusto: CentroCusto;
  exercicio: number; // ano, ex.: 2026
  valorOrcadoAnual: number;
  criadoEm: string;
}

export interface LancamentoRealizado {
  id: string;
  centroCustoId: string;
  competencia: string; // AAAA-MM
  valor: number;
  descricao: string;
  criadoEm: string;
}

/** Uma linha do relatório (um mês do exercício), com a regra explicada. */
export interface LinhaOrcamentaria {
  competencia: string; // AAAA-MM
  orcado: number;
  realizado: number;
  previsto: number;
  regra: string;
}

/** Relatório comparativo Orçado × Realizado × Previsto — evidência exigida pelo R16. */
export interface RelatorioOrcamentario {
  centroCusto: CentroCusto;
  exercicio: number;
  competenciaReferencia: string; // AAAA-MM — divide passado/futuro no rolling forecast
  indice: number; // ex.: 1.05 = +5% aplicado aos meses futuros
  linhas: LinhaOrcamentaria[];
  totalOrcado: number;
  totalRealizado: number;
  totalPrevisto: number;
}

// ---- Gestão Financeira — bloqueio/reserva orçamentária + workflow (R17) ----
// Consome o saldo (orçado − realizado − reservado) do centro de custo criado
// no R16. BLOQUEADA = nada reservado (saldo insuficiente); PENDENTE/APROVADA
// contam como reservado nos próximos cálculos de saldo; REJEITADA libera.
export type StatusSolicitacaoCompra = "BLOQUEADA" | "PENDENTE" | "APROVADA" | "REJEITADA";

export interface SolicitacaoCompra {
  id: string;
  centroCusto: CentroCusto;
  exercicio: number;
  valor: number;
  descricao: string;
  status: StatusSolicitacaoCompra;
  motivo: string; // explica o bloqueio ou a reserva, com os números (cláusula 5.5)
  saldoDisponivelNoMomento: number;
  criadoEm: string;
  decididoEm?: string;
}

// ---- Gestão Financeira — viabilidade econômica de investimento (R19) ----
// Premissas (investimento inicial, fluxos de caixa projetados por período,
// taxa mínima de atratividade) informadas na hora — nada pré-calculado.
export interface AnaliseViabilidade {
  id: string;
  nome: string;
  investimentoInicial: number;
  taxaMinimaAtratividade: number; // ex.: 0.10 = 10% ao período
  fluxosCaixa: number[]; // valor líquido de caixa de cada período (1..N)
  vpl: number; // Valor Presente Líquido
  tir: number | null; // Taxa Interna de Retorno — null se não convergir
  paybackSimples: number | null; // em períodos (fracionário) — null se nunca paga
  paybackDescontado: number | null;
  viavel: boolean; // VPL > 0 e (TIR === null || TIR > taxaMinimaAtratividade)
  explicacao: string;
  criadoEm: string;
}

// ---- Compras e Contratos — contrato com reajuste por índice e alerta de ----
// vencimento (R23). valorAtual reflete os reajustes já aplicados; os marcos
// contratuais (assinatura/reajustes/alerta/vencimento) são montados em
// memória a partir do contrato + histórico de reajustes.
export interface Contrato {
  id: string;
  numero: string;
  fornecedor: string;
  objeto: string;
  valorOriginal: number;
  valorAtual: number;
  dataInicio: string; // AAAA-MM-DD
  dataVencimento: string; // AAAA-MM-DD
  indiceReajuste: string; // ex.: "IPC-FIPE"
  criadoEm: string;
}

export interface ReajusteContrato {
  id: string;
  contratoId: string;
  percentualIndice: number; // ex.: 0.045 = 4,5%, informado na hora (cláusula 5.5)
  valorAnterior: number;
  valorNovo: number;
  dataAplicacao: string; // AAAA-MM-DD
  criadoEm: string;
}

export type TipoMarcoContratual = "ASSINATURA" | "REAJUSTE" | "ALERTA_VENCIMENTO" | "VENCIMENTO";

export interface MarcoContratual {
  tipo: TipoMarcoContratual;
  data: string;
  descricao: string;
}

/** Contrato + linha do tempo + alerta de vencimento — evidência exigida pelo R23. */
export interface ContratoDetalhado extends Contrato {
  reajustes: ReajusteContrato[];
  marcos: MarcoContratual[];
  diasParaVencer: number; // negativo se já venceu
  emAlerta: boolean;
  mensagemAlerta: string;
}

// ---- Escopo ampliado — Licitação e pregão eletrônico interno (R43) ----
// O órgão RODANDO sua própria licitação: edital com itens, sessão de lances
// (regra de menor lance vence), encerramento, ata, homologação e
// adjudicação. Só lances aceitos são gravados — a explicação de rejeição
// volta na resposta, não fica no histórico (mesmo espírito do bloqueio
// orçamentário, R17).
export type StatusLicitacao = "RASCUNHO" | "EM_SESSAO" | "ENCERRADA" | "HOMOLOGADA" | "ADJUDICADA" | "CANCELADA";

export interface ItemLicitacao {
  id: string;
  descricao: string;
  quantidade: number;
  valorEstimado: number;
}

export interface Licitacao {
  id: string;
  numero: string;
  objeto: string;
  modalidade: string;
  status: StatusLicitacao;
  dataAbertura: string; // AAAA-MM-DD
  itens: ItemLicitacao[];
  criadoEm: string;
}

export interface Lance {
  id: string;
  itemId: string;
  fornecedor: string;
  valor: number;
  criadoEm: string;
}

/** Resultado da avaliação de um lance — explicabilidade obrigatória (cláusula 5.5). */
export interface ResultadoLance {
  aceito: boolean;
  motivo: string;
  menorLanceAtual: number | null;
}

export interface ItemComLances {
  item: ItemLicitacao;
  lances: Lance[]; // ordenados do menor para o maior valor
  vencedor?: { fornecedor: string; valor: number };
}

/** Licitação + itens com todos os lances — a ata (evidência exigida pelo R43). */
export interface AtaLicitacao {
  licitacao: Licitacao;
  itensComLances: ItemComLances[];
  valorTotalEstimado: number;
  valorTotalArrematado: number; // soma dos vencedores (0 se algum item não teve lance)
  economiaGerada: number; // valorTotalEstimado - valorTotalArrematado
  geradaEm: string;
}

// --- R48: portal de autoatendimento (self-service) do colaborador/gestor ---

export type TipoSolicitacaoAutoatendimento = "FERIAS" | "DECLARACAO_VINCULO" | "ALTERACAO_DADOS" | "BENEFICIO" | "OUTRO";
export type StatusSolicitacaoAutoatendimento = "PENDENTE" | "APROVADA" | "REJEITADA";

/** Identificação resumida do empregado — usada onde só id/matrícula/nome importam (sem Auth ainda, ver R32/R33). */
export interface EmpregadoResumo {
  id: string;
  matricula: string;
  nome: string;
}

export interface SolicitacaoAutoatendimento {
  id: string;
  empregado: EmpregadoResumo;
  tipo: TipoSolicitacaoAutoatendimento;
  descricao: string;
  status: StatusSolicitacaoAutoatendimento;
  decisor: EmpregadoResumo | null;
  justificativaDecisao: string | null;
  criadoEm: string;
  decididoEm: string | null;
}

/** Resultado da avaliação de segregação de funções + regras da decisão — explicabilidade obrigatória (cláusula 5.5). */
export interface ResultadoDecisaoSolicitacao {
  permitido: boolean;
  motivo: string;
}

// --- R50: motor de workflow/BPM genérico e reutilizável entre módulos ---

export type StatusWorkflowInstancia = "EM_ANDAMENTO" | "APROVADO" | "REJEITADO";

export interface EtapaWorkflow {
  nome: string;
  aprovador: string; // pessoa/papel designado para decidir esta etapa (ex.: "Maria — Gestora financeira")
}

export interface WorkflowDefinicao {
  id: string;
  nome: string;
  etapas: EtapaWorkflow[]; // em ordem
  criadoEm: string;
}

export interface HistoricoEtapaWorkflow {
  etapa: string;
  etapaIndex: number;
  decisorNome: string;
  aprovado: boolean;
  justificativa: string | null;
  decididoEm: string;
}

/** Tipo da entidade referenciada por uma instância — orienta quais campos de "detalhes" fazem sentido. */
export type TipoEntidadeWorkflow = "CONTRATO" | "COMPRA" | "FERIAS" | "OUTRO";

export interface WorkflowInstancia {
  id: string;
  definicao: { id: string; nome: string; etapas: EtapaWorkflow[] };
  entidadeTipo: TipoEntidadeWorkflow;
  entidadeId: string;
  detalhes: Record<string, unknown>; // conforme entidadeTipo: COMPRA={valor,justificativa}, CONTRATO={valor,dataInicio,dataFim}, FERIAS={dataInicio,dataFim}, OUTRO={descricao}
  etapaAtual: number; // index da etapa pendente (0-based); se concluído/rejeitado, é a última decidida
  proximoAprovador: string | null; // etapas[etapaAtual].aprovador, só quando EM_ANDAMENTO
  status: StatusWorkflowInstancia;
  historico: HistoricoEtapaWorkflow[];
  criadoEm: string;
}

/** Resultado da avaliação de avanço de etapa — explicabilidade obrigatória (cláusula 5.5). */
export interface ResultadoAvancoWorkflow {
  permitido: boolean;
  motivo: string;
  novaEtapaAtual?: number;
  novoStatus?: StatusWorkflowInstancia;
}

// --- R51: motor de integrações plugável (arquitetura de conector) ---

export type TipoConector = "HTTP_WEBHOOK" | "SIMULADO";
export type StatusExecucaoConector = "SUCESSO" | "FALHA";

export interface ConectorDefinicao {
  id: string;
  nome: string;
  tipo: TipoConector;
  configuracao: Record<string, unknown>; // formato depende do tipo — validado por validarConfiguracao (motor.ts)
  criadoEm: string;
}

export interface ExecucaoConector {
  id: string;
  conector: { id: string; nome: string; tipo: TipoConector };
  payloadEnviado: Record<string, unknown>;
  status: StatusExecucaoConector;
  resposta: string;
  executadoEm: string;
}

/** Resultado da validação da configuração de um conector — explicabilidade obrigatória (cláusula 5.5). */
export interface ResultadoValidacaoConector {
  valido: boolean;
  motivo: string;
}

// --- R52: GRC (governança, riscos e compliance) — portal do fornecedor (R21) + trilha de auditoria (R34) ---

export type TipoDocumentoFornecedor = "NF" | "CND";
export type StatusFornecedor = "HABILITADO" | "PENDENTE" | "INABILITADO";

export interface DocumentoFornecedor {
  id: string;
  tipo: TipoDocumentoFornecedor;
  referencia: string;
  dataValidade: string | null; // AAAA-MM-DD; nulo para NF
  enviadoEm: string;
}

export interface Fornecedor {
  id: string;
  nome: string;
  cnpj: string;
  status: StatusFornecedor;
  documentos: DocumentoFornecedor[];
  criadoEm: string;
}

/** Resultado da avaliação de habilitação — explicabilidade obrigatória (cláusula 5.5). */
export interface ResultadoHabilitacaoFornecedor {
  status: StatusFornecedor;
  motivo: string;
}

export interface EventoAuditoria {
  id: number;
  atorId: string | null;
  acao: string;
  entidade: string;
  entidadeId: string | null;
  antes: unknown;
  depois: unknown;
  ocorridoEm: string;
}

// --- R53: protocolo e tramitação de processos ---

export type StatusProcesso = "ABERTO" | "EM_TRAMITACAO" | "CONCLUIDO" | "ARQUIVADO";
export type StatusPrazoProcesso = "DENTRO_DO_PRAZO" | "PROXIMO_DO_VENCIMENTO" | "VENCIDO";

export interface TramitacaoProcesso {
  id: string;
  setorOrigem: string;
  setorDestino: string;
  observacao: string | null;
  tramitadoEm: string;
}

export interface Processo {
  id: string;
  numeroProtocolo: string;
  assunto: string;
  interessado: string;
  setorAtual: string;
  dataAutuacao: string; // AAAA-MM-DD
  prazoDias: number;
  status: StatusProcesso;
  diasRestantes: number;
  statusPrazo: StatusPrazoProcesso;
  tramitacoes: TramitacaoProcesso[];
  criadoEm: string;
}

/** Resultado da avaliação de uma tramitação — explicabilidade obrigatória (cláusula 5.5). */
export interface ResultadoTramitacao {
  permitido: boolean;
  motivo: string;
}

// --- R44: recrutamento e seleção (vaga → inscrição → triagem → seleção → admissão) ---

export type StatusVaga = "ABERTA" | "ENCERRADA";
export type StatusCandidatura = "INSCRITO" | "APROVADO_TRIAGEM" | "REPROVADO_TRIAGEM" | "SELECIONADO" | "NAO_SELECIONADO" | "ADMITIDO";

export interface Vaga {
  id: string;
  titulo: string;
  requisitos: string;
  atribuicoes: string;
  numeroVagas: number;
  status: StatusVaga;
  criadoEm: string;
}

export interface Candidatura {
  id: string;
  vaga: { id: string; titulo: string };
  nomeCandidato: string;
  contato: string;
  status: StatusCandidatura;
  motivoDecisao: string | null;
  criadoEm: string;
}

/** Resultado da avaliação de uma transição de candidatura — explicabilidade obrigatória (cláusula 5.5). */
export interface ResultadoTransicaoCandidatura {
  permitido: boolean;
  motivo: string;
}

// --- R45: carreira e mobilidade interna ---

export interface NivelCarreira {
  nome: string;
  salarioMinimo: number;
  salarioMaximo: number;
  tempoMinimoMeses: number;
}

export interface PlanoCarreira {
  id: string;
  cargo: string;
  niveis: NivelCarreira[]; // em ordem
  criadoEm: string;
}

export type TipoMovimentacaoCarreira = "PROGRESSAO" | "MOBILIDADE";

export interface MovimentacaoCarreira {
  id: string;
  tipo: TipoMovimentacaoCarreira;
  nivelAnteriorIndex: number | null;
  nivelNovoIndex: number | null;
  setorAnterior: string | null;
  setorNovo: string | null;
  motivo: string | null;
  ocorridoEm: string;
}

export interface PosicaoCarreira {
  id: string;
  empregado: EmpregadoResumo;
  plano: { id: string; cargo: string; niveis: NivelCarreira[] };
  nivelAtualIndex: number;
  dataInicioNivel: string;
  setorAtual: string;
  mesesNoNivel: number;
  elegivelProgressao: boolean;
  motivoElegibilidade: string;
  movimentacoes: MovimentacaoCarreira[];
}

/** Resultado da avaliação de elegibilidade para progressão — explicabilidade obrigatória (cláusula 5.5). */
export interface ResultadoElegibilidadeProgressao {
  elegivel: boolean;
  motivo: string;
}

// --- R46: avaliação comportamental (perfil DISC) ---

export type LetraDisc = "D" | "I" | "S" | "C";

export interface RespostaBlocoDisc {
  blocoIndex: number;
  maisLetra: LetraDisc;
  menosLetra: LetraDisc;
}

export interface PontuacaoDisc {
  D: number;
  I: number;
  S: number;
  C: number;
}

export interface AvaliacaoDisc {
  id: string;
  empregado: EmpregadoResumo;
  respostas: RespostaBlocoDisc[];
  pontuacao: PontuacaoDisc;
  perfilPrimario: string; // uma ou mais letras, ex.: "D" ou "DI" em caso de empate
  aplicadaEm: string;
}

/** Resultado da validação das respostas — explicabilidade obrigatória (cláusula 5.5). */
export interface ResultadoValidacaoDisc {
  valido: boolean;
  motivo: string;
}

// --- R47: tipos específicos de benefício (creche, assistência médica, estágio, SST) ---

export type TipoBeneficioEspecifico = "AUXILIO_CRECHE" | "ASSISTENCIA_MEDICA" | "ESTAGIO" | "SST";
export type StatusBeneficioEspecifico = "AINDA_NAO_INICIADO" | "ATIVO" | "ENCERRADO";

export interface BeneficioEspecifico {
  id: string;
  empregado: EmpregadoResumo;
  tipo: TipoBeneficioEspecifico;
  dataInicio: string;
  dataFim: string | null;
  valorMensal: number | null;
  detalhes: Record<string, unknown>;
  status: StatusBeneficioEspecifico;
  criadoEm: string;
}

/** Resultado da validação de um benefício específico — explicabilidade obrigatória (cláusula 5.5). */
export interface ResultadoValidacaoBeneficio {
  valido: boolean;
  motivo: string;
}

// --- R49: dashboards preditivos ---

export interface PontoSerie {
  periodo: string; // AAAA-MM
  valor: number;
}

export type Tendencia = "CRESCENTE" | "DECRESCENTE" | "ESTAVEL";

export interface ProjecaoPreditiva {
  id: string;
  nome: string;
  pontosHistoricos: PontoSerie[];
  pontosProjetados: PontoSerie[];
  inclinacao: number;
  tendencia: Tendencia;
  criadoEm: string;
}

/** Resultado da validação da série histórica — explicabilidade obrigatória (cláusula 5.5). */
export interface ResultadoValidacaoSerie {
  valido: boolean;
  motivo: string;
}

// --- R04: cadastro de diversas jornadas de trabalho ---

export type DiaSemana = "SEG" | "TER" | "QUA" | "QUI" | "SEX" | "SAB" | "DOM";

export interface JornadaTrabalho {
  id: string;
  nome: string;
  diasSemana: DiaSemana[];
  horarioEntrada: string; // "HH:MM"
  horarioSaida: string; // "HH:MM"
  cargaHorariaSemanal: number;
  criadoEm: string;
}

/** Resultado da validação de uma jornada — explicabilidade obrigatória (cláusula 5.5). */
export interface ResultadoValidacaoJornada {
  valido: boolean;
  motivo: string;
}

// --- R06: assinatura eletrônica do espelho de ponto ---

export type PapelAssinatura = "EMPREGADO" | "CHEFIA";

export interface AssinaturaEspelhoPonto {
  id: string;
  empregado: EmpregadoResumo;
  competencia: string; // AAAA-MM
  papel: PapelAssinatura;
  nomeAssinante: string;
  assinadoEm: string;
}

/** Resultado da avaliação de uma assinatura — explicabilidade obrigatória (cláusula 5.5). */
export interface ResultadoAssinatura {
  permitido: boolean;
  motivo: string;
}

// --- R09: cadastro de curso de capacitação ---

export type ModalidadeCurso = "PRESENCIAL" | "EAD" | "SEMIPRESENCIAL";

export interface CursoCapacitacao {
  id: string;
  nome: string;
  modalidade: ModalidadeCurso;
  cargaHoraria: number;
  dataInicio: string;
  dataFim: string;
  vagas: number;
  inscritos: number;
  criadoEm: string;
}

export interface InscricaoCapacitacao {
  id: string;
  curso: { id: string; nome: string };
  empregado: EmpregadoResumo;
  inscritoEm: string;
}

/** Resultado da avaliação de uma inscrição — explicabilidade obrigatória (cláusula 5.5). */
export interface ResultadoInscricaoCurso {
  permitido: boolean;
  motivo: string;
}

// --- R10: avaliação de desempenho do empregado (genérica) ---

export interface CriterioAvaliacaoDesempenho {
  nome: string;
  nota: number; // 0-10
  peso: number;
}

export interface AvaliacaoDesempenho {
  id: string;
  empregado: EmpregadoResumo;
  avaliadorNome: string;
  periodo: string;
  criterios: CriterioAvaliacaoDesempenho[];
  notaFinal: number;
  criadoEm: string;
}

/** Resultado da validação dos critérios — explicabilidade obrigatória (cláusula 5.5). */
export interface ResultadoValidacaoAvaliacao {
  valido: boolean;
  motivo: string;
}

// --- R13: cadastro de dependente ---

export type ParentescoDependente = "FILHO" | "CONJUGE" | "ENTEADO" | "OUTRO";

export interface Dependente {
  id: string;
  empregado: EmpregadoResumo;
  nome: string;
  dataNascimento: string;
  parentesco: ParentescoDependente;
  criadoEm: string;
}

/** Resultado da validação do dependente — explicabilidade obrigatória (cláusula 5.5). */
export interface ResultadoValidacaoDependente {
  valido: boolean;
  motivo: string;
}

// --- R12: cadastro de beneficiário + envio de documento para reembolso ---

export type TipoBeneficiario = "TITULAR" | "DEPENDENTE";
export type StatusReembolso = "PENDENTE" | "APROVADO" | "REJEITADO";

export interface Beneficiario {
  id: string;
  empregado: EmpregadoResumo;
  nome: string;
  cpf: string;
  tipo: TipoBeneficiario;
  criadoEm: string;
}

export interface SolicitacaoReembolso {
  id: string;
  beneficiario: { id: string; nome: string };
  descricao: string;
  valor: number;
  documentoNome: string;
  documentoTipo: string;
  status: StatusReembolso;
  criadoEm: string;
}

/** Resultado da validação de beneficiário/reembolso — explicabilidade obrigatória (cláusula 5.5). */
export interface ResultadoValidacaoReembolso {
  valido: boolean;
  motivo: string;
}

// --- R30: LGPD — anonimização/exclusão lógica de registro ---

export type EntidadeAnonimizavel = "empregado" | "dependente" | "beneficiario";

export interface SolicitacaoAnonimizacao {
  id: string;
  entidade: EntidadeAnonimizavel;
  entidadeId: string;
  campos: string[];
  valoresAnteriores: Record<string, string>;
  executadoEm: string;
}

/** Resultado da validação da solicitação de anonimização — explicabilidade obrigatória (cláusula 5.5). */
export interface ResultadoValidacaoAnonimizacao {
  valido: boolean;
  motivo: string;
}

// --- R32/R33: perfil de acesso (RBAC de demonstração — sem Supabase Auth ainda, ver R35) ---

export type PapelAcesso = "ADMIN" | "RH" | "FINANCEIRO" | "AUDITOR" | "RESTRITO";

// --- R36: log de acessos e relatório de tempo de resposta (performance) ---

export interface RegistroAcesso {
  metodo: string;
  caminho: string;
  status: number;
  duracaoMs: number;
  papelAcesso: string | null;
  ocorridoEm: string;
}

export interface EstatisticasResposta {
  totalRequisicoes: number;
  mediaMs: number;
  p95Ms: number;
  minMs: number;
  maxMs: number;
  taxaErroPct: number;
}

// --- R38: painel em tempo real com filtros salvos (reaproveita o catálogo de datasets do R24) ---

export type OperadorFiltroPainel = "IGUAL" | "CONTEM" | "MAIOR_QUE" | "MENOR_QUE";

export interface FiltroPainel {
  campo: string;
  operador: OperadorFiltroPainel;
  valor: string;
}

export interface PainelSalvo {
  id: string;
  nome: string;
  dataset: string;
  filtros: FiltroPainel[];
  criadoEm: string;
}

/** Resultado da validação de um filtro/painel — explicabilidade obrigatória (cláusula 5.5). */
export interface ResultadoValidacaoPainel {
  valido: boolean;
  motivo: string;
}

// --- R39: form builder genérico — criar formulário e publicar para uso imediato ---

export type TipoCampoFormulario = "TEXTO" | "NUMERO" | "DATA" | "SELECAO";

export interface CampoFormulario {
  id: string;
  rotulo: string;
  tipo: TipoCampoFormulario;
  obrigatorio: boolean;
  opcoes?: string[]; // obrigatório quando tipo === "SELECAO"
}

export interface FormularioPublicado {
  id: string;
  titulo: string;
  descricao: string;
  campos: CampoFormulario[];
  criadoEm: string;
}

export interface RespostaFormulario {
  id: string;
  formularioId: string;
  respostas: Record<string, string>; // chave = CampoFormulario.id
  criadoEm: string;
}

/** Resultado da validação de formulário/resposta — explicabilidade obrigatória (cláusula 5.5). */
export interface ResultadoValidacaoFormulario {
  valido: boolean;
  motivo: string;
}

// --- R24: API REST de extração de dados para BI de terceiros (ex.: Power BI) ---

export interface DatasetBi {
  nome: string;
  titulo: string;
  descricao: string;
  campos: string[];
}
