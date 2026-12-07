// apps/api/src/conciliacao/persistencia.ts — Persistência da conciliação OFX (R18) no Supabase.
// Mesmo padrão de apps/api/src/folha/persistencia.ts: best-effort — o resultado da importação
// (lançamentos + categorização) sempre volta ao usuário, mesmo que o Supabase esteja fora do ar
// ou sem .env.local configurado (dev local). Grava: extrato_importado, lancamento_bancario (1 linha
// por lançamento) e audit_log (R34), seguindo a migração 0002_conciliacao.sql.
import type { SugestaoCategoria } from "../../../integrations/banco/index.js";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoImportacaoOFX {
  totalLancamentos: number;
  somaCreditos: number;
  somaDebitos: number;
  sugestoes: SugestaoCategoria[];
}

export interface ResultadoPersistenciaConciliacao {
  persistido: boolean;
  motivo?: string; // preenchido só quando persistido = false
  extratoId?: string;
}

export async function persistirConciliacao(
  nomeArquivo: string | undefined,
  resultado: ResultadoImportacaoOFX
): Promise<ResultadoPersistenciaConciliacao> {
  const client = supabaseAdmin();
  if (!client) {
    return { persistido: false, motivo: "Supabase não configurado (ver apps/api/.env.example)." };
  }

  try {
    const tenantId = await tenantUnicoId(client);
    if (!tenantId) {
      return {
        persistido: false,
        motivo: "Nenhum tenant cadastrado — rode 0001_fundacao.sql e crie um tenant antes de persistir.",
      };
    }

    // 1) Extrato — 1 linha por arquivo OFX processado (rastreio p/ a Comissão)
    const { data: extratoRow, error: erroExtrato } = await client
      .from("extrato_importado")
      .insert({
        tenant_id: tenantId,
        nome_arquivo: nomeArquivo ?? null,
        total_lancamentos: resultado.totalLancamentos,
        soma_creditos: resultado.somaCreditos,
        soma_debitos: resultado.somaDebitos,
        importado_por: null, // sem Auth ainda (R32/R33 pendente)
      })
      .select("id")
      .single();
    if (erroExtrato || !extratoRow) {
      return { persistido: false, motivo: `Falha ao gravar extrato_importado: ${erroExtrato?.message ?? "sem retorno"}` };
    }
    const extratoId = extratoRow.id as string;

    // 2) Lançamentos com a sugestão do motor (explicabilidade — R18)
    if (resultado.sugestoes.length > 0) {
      const { error: erroLancs } = await client.from("lancamento_bancario").insert(
        resultado.sugestoes.map((s) => ({
          tenant_id: tenantId,
          extrato_id: extratoId,
          data: s.lancamento.data,
          valor: s.lancamento.valor,
          descricao: s.lancamento.descricao,
          documento: s.lancamento.documento ?? null,
          categoria_sugerida: s.categoriaSugerida,
          confianca: s.confianca,
          regra: s.regra,
        }))
      );
      if (erroLancs) {
        return {
          persistido: false,
          motivo: `Extrato gravado, mas falhou ao gravar lançamentos: ${erroLancs.message}`,
          extratoId,
        };
      }
    }

    // 3) Trilha de auditoria (R34)
    const auditoria = await gravarAuditoria(client, {
      tenantId: tenantId,
      acao: "CREATE",
      entidade: "extrato_importado",
      entidadeId: extratoId,
      depois: resultado as unknown as Record<string, unknown>,
    });
    if (!auditoria.ok) {
      return { persistido: false, motivo: `Extrato gravado, mas falhou o audit_log: ${auditoria.erro}`, extratoId };
    }

    return { persistido: true, extratoId };
  } catch (e) {
    const mensagem = e instanceof Error ? e.message : "erro desconhecido";
    return { persistido: false, motivo: `Falha inesperada ao persistir: ${mensagem}` };
  }
}
