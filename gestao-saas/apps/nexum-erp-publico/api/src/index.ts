// apps/api — entrada da API (Node + Express + TS).
// Rotas validam entrada e chamam services; tudo responde ApiResponse<T> (CONVENTIONS.md).
import express from "express";
import { rotaConciliacao } from "./routes/conciliacao.js";
import { rotaSiafem } from "./routes/siafem.js";
import { rotaFolha } from "./routes/folha.js";
import { rotaESocial } from "./routes/esocial.js";
import { rotaR22 } from "./routes/r22.js";
import { rotaOrcamento } from "./routes/orcamento.js";
import { rotaViabilidade } from "./routes/viabilidade.js";
import { rotaContratos } from "./routes/contratos.js";
import { rotaLicitacao } from "./routes/licitacao.js";
import { rotaAutoatendimento } from "./routes/autoatendimento.js";
import { rotaWorkflow } from "./routes/workflow.js";
import { rotaIntegracoes } from "./routes/integracoes.js";
import { rotaGrc } from "./routes/grc.js";
import { rotaProtocolo } from "./routes/protocolo.js";
import { rotaRecrutamento } from "./routes/recrutamento.js";
import { rotaCarreira } from "./routes/carreira.js";
import { rotaDisc } from "./routes/disc.js";
import { rotaBeneficios } from "./routes/beneficios.js";
import { rotaPreditivo } from "./routes/preditivo.js";
import { rotaJornada } from "./routes/jornada.js";
import { rotaAssinatura } from "./routes/assinatura.js";
import { rotaCapacitacao } from "./routes/capacitacao.js";
import { rotaAvaliacao } from "./routes/avaliacao.js";
import { rotaDependente } from "./routes/dependente.js";
import { rotaBeneficiario } from "./routes/beneficiario.js";
import { rotaLgpd } from "./routes/lgpd.js";
import { rotaBi } from "./routes/bi.js";
import { rotaPerformance } from "./routes/performance.js";
import { rotaPainel } from "./routes/painel.js";
import { rotaFormulario } from "./routes/formulario.js";
import { bloquearEscritaDeAuditor } from "./middleware/perfilAcesso.js";
import { logAcesso } from "./middleware/logAcesso.js";
import { contextoRequisicao } from "./middleware/contextoRequisicao.js";

const app = express();
app.use(logAcesso); // R36 — log de acessos + tempo de resposta de toda requisição
app.use(express.json({ limit: "5mb" })); // OFX vem como texto no corpo
app.use(express.text({ type: ["text/plain", "application/x-ofx"], limit: "5mb" }));
app.use(contextoRequisicao); // NX-1 R10 — quem está agindo (ator do audit_log) + IP
app.use(bloquearEscritaDeAuditor); // R33 — auditor é somente leitura em todo o sistema

app.get("/health", (_req, res) => res.json({ ok: true, data: { status: "up" } }));
app.use("/api/conciliacao", rotaConciliacao);
app.use("/api/siafem", rotaSiafem);
app.use("/api/folha", rotaFolha);
app.use("/api/esocial", rotaESocial);
app.use("/api/r22", rotaR22);
app.use("/api/orcamento", rotaOrcamento);
app.use("/api/viabilidade", rotaViabilidade);
app.use("/api/contratos", rotaContratos);
app.use("/api/licitacao", rotaLicitacao);
app.use("/api/autoatendimento", rotaAutoatendimento);
app.use("/api/workflow", rotaWorkflow);
app.use("/api/integracoes", rotaIntegracoes);
app.use("/api/grc", rotaGrc);
app.use("/api/protocolo", rotaProtocolo);
app.use("/api/recrutamento", rotaRecrutamento);
app.use("/api/carreira", rotaCarreira);
app.use("/api/disc", rotaDisc);
app.use("/api/beneficios", rotaBeneficios);
app.use("/api/preditivo", rotaPreditivo);
app.use("/api/jornadas", rotaJornada);
app.use("/api/assinaturas", rotaAssinatura);
app.use("/api/capacitacao", rotaCapacitacao);
app.use("/api/avaliacao", rotaAvaliacao);
app.use("/api/dependente", rotaDependente);
app.use("/api/beneficiario", rotaBeneficiario);
app.use("/api/lgpd", rotaLgpd);
app.use("/api/bi", rotaBi);
app.use("/api/performance", rotaPerformance);
app.use("/api/paineis", rotaPainel);
app.use("/api/formularios", rotaFormulario);

// Este arquivo é o server entrypoint reconhecido pela Vercel (runtime Node.js):
// ela detecta o app pelo app.listen() e roteia TODA requisição para cá, sem
// precisar de função catch-all em api/. A porta só vale em dev local — na
// Vercel ela vem da env PORT e o listen é interceptado pela plataforma.
const porta = Number(process.env.PORT ?? 3001);
app.listen(porta, () => console.log(`[api] rodando em http://localhost:${porta}`));

export default app;
