"use client";
// R03/R15 — eventos eSocial (S-2220 exame ocupacional / S-2300 estagiário).
// Evidência exigida: comprovação de envio na tela de envios do sistema. O XML é
// gerado mesmo sem o certificado e-CNPJ A1 configurado (estado esperado até o
// certificado chegar); o envio real só acontece quando ESOCIAL_CERT_PFX_PATH e
// os demais campos estiverem no .env.local da API.
import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, ChevronDown, FileSignature, Send, XCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type TipoEvento = "S-1000" | "S-2220" | "S-2300";

interface FormS1000 {
  classTrib: string;
  iniValid: string;
}

interface FormS2220 {
  cpfTrabalhador: string;
  matricula: string;
  dataExame: string;
  tipoExame: string;
  resultado: string;
  medicoResponsavel: string;
  crm: string;
  ufCrm: string;
}

interface FormS2300 {
  cpfEstagiario: string;
  nomeEstagiario: string;
  dataInicio: string;
  instituicaoEnsino: string;
  cnpjInstituicao: string;
  areaAtuacao: string;
  cargaHorariaSemanal: string;
}

interface EventoRegistro {
  id: string;
  tipo: string;
  cpf: string;
  xmlGerado: string;
  protocolo: string | null;
  status: "gerado" | "enviado" | "processado" | "rejeitado";
  mensagem: string | null;
  criadoEm: string;
}

const ROTULO_STATUS: Record<EventoRegistro["status"], { texto: string; className: string }> = {
  gerado: { texto: "XML gerado — não enviado", className: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30" },
  enviado: { texto: "Enviado ao eSocial", className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30" },
  processado: { texto: "Processado", className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30" },
  rejeitado: { texto: "Rejeitado", className: "bg-destructive/15 text-destructive border-destructive/30" },
};

const vazioS1000: FormS1000 = { classTrib: "02", iniValid: "" };
const vazioS2220: FormS2220 = { cpfTrabalhador: "", matricula: "", dataExame: "", tipoExame: "PERIODICO", resultado: "APTO", medicoResponsavel: "", crm: "", ufCrm: "" };
const vazioS2300: FormS2300 = { cpfEstagiario: "", nomeEstagiario: "", dataInicio: "", instituicaoEnsino: "", cnpjInstituicao: "", areaAtuacao: "", cargaHorariaSemanal: "" };

export default function EventosESocial() {
  const [tipo, setTipo] = useState<TipoEvento>("S-1000");
  const [formS1000, setFormS1000] = useState(vazioS1000);
  const [formS2220, setFormS2220] = useState(vazioS2220);
  const [formS2300, setFormS2300] = useState(vazioS2300);
  const [historico, setHistorico] = useState<EventoRegistro[]>([]);
  const [erro, setErro] = useState<string>();
  const [enviando, setEnviando] = useState(false);
  const [xmlAberto, setXmlAberto] = useState(false);
  const [resultado, setResultado] = useState<{
    xml: string;
    persistido: boolean;
    avisoPersistencia?: string;
    status: "gerado" | "enviado" | "rejeitado";
    protocolo?: string;
    mensagemEnvio?: string;
  }>();

  async function carregarHistorico() {
    try {
      const r = await fetch("/api/esocial/eventos");
      const j = await r.json();
      if (j.ok) setHistorico(j.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar gerar um evento */ }
  }

  useEffect(() => { carregarHistorico(); }, []);

  async function gerarEEnviar() {
    setErro(undefined);
    setResultado(undefined);
    setXmlAberto(false);
    setEnviando(true);
    try {
      const payload =
        tipo === "S-1000"
          ? formS1000
          : tipo === "S-2220"
            ? formS2220
            : { ...formS2300, cargaHorariaSemanal: Number(String(formS2300.cargaHorariaSemanal).replace(",", ".")) };
      const cpf = tipo === "S-1000" ? "" : tipo === "S-2220" ? formS2220.cpfTrabalhador : formS2300.cpfEstagiario;

      const r = await fetch("/api/esocial/eventos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tipo, cpf, payload }),
      });
      const j = await r.json();
      if (!j.ok) setErro(j.error?.mensagem);
      else {
        setResultado(j.data);
        await carregarHistorico();
      }
    } catch {
      setErro("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviando(false); }
  }

  const banner = !resultado
    ? undefined
    : resultado.status === "enviado"
      ? { card: "border-emerald-500/30 bg-emerald-500/10", texto: "text-emerald-700 dark:text-emerald-400" }
      : resultado.status === "rejeitado"
        ? { card: "border-destructive/30 bg-destructive/10", texto: "text-destructive" }
        : { card: "border-amber-500/30 bg-amber-500/10", texto: "text-amber-700 dark:text-amber-400" };

  const totalEventos = historico.length;
  const enviadosOuProcessados = historico.filter((e) => e.status === "enviado" || e.status === "processado").length;
  const rejeitados = historico.filter((e) => e.status === "rejeitado").length;
  const pendentes = historico.filter((e) => e.status === "gerado").length;

  const kpis = [
    { label: "Total de eventos", valor: String(totalEventos), icon: FileSignature },
    { label: "Enviados/processados", valor: String(enviadosOuProcessados), icon: CheckCircle2 },
    { label: "Pendentes de envio", valor: String(pendentes), icon: Send },
    { label: "Rejeitados", valor: String(rejeitados), icon: XCircle },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-4/15 text-chart-4">
          <FileSignature className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo 06 · R03 · R15</p>
          <h1 className="text-2xl font-semibold tracking-tight">Eventos eSocial</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            O XML do evento é gerado e assinado digitalmente com o certificado <strong className="text-foreground">e-CNPJ A1</strong> e
            enviado ao ambiente de <strong className="text-foreground">homologação</strong> do eSocial. Se o certificado ainda não
            estiver configurado no servidor, o XML é gerado normalmente (evidência mínima) e o envio fica
            pendente — o banner explica o motivo.
          </p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label}>
              <CardHeader className="space-y-1 p-4">
                <div className="flex items-center justify-between">
                  <CardDescription className="text-xs uppercase tracking-wide">{kpi.label}</CardDescription>
                  <Icon className="h-4 w-4 text-muted-foreground" />
                </div>
                <CardTitle className="font-mono text-2xl">{kpi.valor}</CardTitle>
              </CardHeader>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tela de envios (histórico)</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tipo</TableHead>
                <TableHead>CPF</TableHead>
                <TableHead>Protocolo</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Mensagem</TableHead>
                <TableHead>Quando</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {historico.length === 0 && (
                <TableRow><TableCell colSpan={6} className="text-muted-foreground">Nenhum evento gerado ainda.</TableCell></TableRow>
              )}
              {historico.map((ev) => (
                <TableRow key={ev.id}>
                  <TableCell className="font-mono text-xs">{ev.tipo}</TableCell>
                  <TableCell>{ev.cpf}</TableCell>
                  <TableCell className="font-mono text-xs">{ev.protocolo ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={ROTULO_STATUS[ev.status].className}>{ROTULO_STATUS[ev.status].texto}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{ev.mensagem}</TableCell>
                  <TableCell className="font-mono text-xs">{new Date(ev.criadoEm).toLocaleString("pt-BR")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Gerar e enviar evento</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pt-2">
          <Tabs value={tipo} onValueChange={(v) => setTipo(v as TipoEvento)}>
            <TabsList>
              <TabsTrigger value="S-1000">S-1000 — Empregador (pré-requisito)</TabsTrigger>
              <TabsTrigger value="S-2220">S-2220 — Exame ocupacional (R03)</TabsTrigger>
              <TabsTrigger value="S-2300">S-2300 — Estagiário (R15)</TabsTrigger>
            </TabsList>
          </Tabs>

          {tipo === "S-1000" ? (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground max-w-2xl">
                O eSocial exige que este evento seja o primeiro aceito para o CNPJ em cada ambiente
                (inclusive homologação) — sem ele, S-2220 e S-2300 são rejeitados. Envie uma vez só.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Classificação tributária (classTrib)</Label>
                  <Input value={formS1000.classTrib} onChange={(e) => setFormS1000({ ...formS1000, classTrib: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Início de validade (AAAA-MM)</Label>
                  <Input placeholder="2026-07" value={formS1000.iniValid} onChange={(e) => setFormS1000({ ...formS1000, iniValid: e.target.value })} />
                </div>
              </div>
            </div>
          ) : tipo === "S-2220" ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label>CPF do trabalhador</Label>
                <Input value={formS2220.cpfTrabalhador} onChange={(e) => setFormS2220({ ...formS2220, cpfTrabalhador: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Matrícula</Label>
                <Input value={formS2220.matricula} onChange={(e) => setFormS2220({ ...formS2220, matricula: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Data do exame</Label>
                <Input type="date" value={formS2220.dataExame} onChange={(e) => setFormS2220({ ...formS2220, dataExame: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Tipo de exame</Label>
                <Select value={formS2220.tipoExame} onValueChange={(v) => setFormS2220({ ...formS2220, tipoExame: v })}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ADMISSIONAL">Admissional</SelectItem>
                    <SelectItem value="PERIODICO">Periódico</SelectItem>
                    <SelectItem value="RETORNO_TRABALHO">Retorno ao trabalho</SelectItem>
                    <SelectItem value="MUDANCA_FUNCAO">Mudança de função</SelectItem>
                    <SelectItem value="DEMISSIONAL">Demissional</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Resultado</Label>
                <Select value={formS2220.resultado} onValueChange={(v) => setFormS2220({ ...formS2220, resultado: v })}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="APTO">Apto</SelectItem>
                    <SelectItem value="INAPTO">Inapto</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Médico responsável</Label>
                <Input value={formS2220.medicoResponsavel} onChange={(e) => setFormS2220({ ...formS2220, medicoResponsavel: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>CRM</Label>
                <Input value={formS2220.crm} onChange={(e) => setFormS2220({ ...formS2220, crm: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>UF do CRM</Label>
                <Input value={formS2220.ufCrm} onChange={(e) => setFormS2220({ ...formS2220, ufCrm: e.target.value })} />
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label>CPF do estagiário</Label>
                <Input value={formS2300.cpfEstagiario} onChange={(e) => setFormS2300({ ...formS2300, cpfEstagiario: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Nome do estagiário</Label>
                <Input value={formS2300.nomeEstagiario} onChange={(e) => setFormS2300({ ...formS2300, nomeEstagiario: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Data de início</Label>
                <Input type="date" value={formS2300.dataInicio} onChange={(e) => setFormS2300({ ...formS2300, dataInicio: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Instituição de ensino</Label>
                <Input value={formS2300.instituicaoEnsino} onChange={(e) => setFormS2300({ ...formS2300, instituicaoEnsino: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>CNPJ da instituição</Label>
                <Input value={formS2300.cnpjInstituicao} onChange={(e) => setFormS2300({ ...formS2300, cnpjInstituicao: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Área de atuação</Label>
                <Input value={formS2300.areaAtuacao} onChange={(e) => setFormS2300({ ...formS2300, areaAtuacao: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Carga horária semanal</Label>
                <Input value={formS2300.cargaHorariaSemanal} onChange={(e) => setFormS2300({ ...formS2300, cargaHorariaSemanal: e.target.value })} />
              </div>
            </div>
          )}

          <Button onClick={gerarEEnviar} disabled={enviando}>
            <Send className="h-4 w-4" />
            {enviando ? "Gerando e enviando..." : "Gerar e enviar"}
          </Button>

          {erro && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao gerar o evento</AlertTitle>
              <AlertDescription>{erro}</AlertDescription>
            </Alert>
          )}

          {resultado && banner && (
            <Alert className={banner.card}>
              <AlertTitle className={banner.texto}>{ROTULO_STATUS[resultado.status].texto}</AlertTitle>
              <AlertDescription className={banner.texto}>
                {resultado.protocolo && <div>Protocolo: {resultado.protocolo}</div>}
                {resultado.mensagemEnvio && <div>{resultado.mensagemEnvio}</div>}
                <div className="mt-1 opacity-85">
                  {resultado.persistido ? "Registrado no Supabase (evento_esocial + audit_log)." : `Não persistido: ${resultado.avisoPersistencia ?? "motivo desconhecido"}`}
                </div>
                <button
                  type="button"
                  onClick={() => setXmlAberto((v) => !v)}
                  className="mt-2 flex items-center gap-1 text-xs font-medium underline underline-offset-2"
                >
                  <ChevronDown className={`h-3 w-3 transition-transform ${xmlAberto ? "rotate-180" : ""}`} />
                  Ver XML gerado
                </button>
                {xmlAberto && (
                  <pre className="mt-2 max-h-[300px] overflow-auto rounded-md bg-muted p-2 text-[11px] whitespace-pre-wrap text-foreground">{resultado.xml}</pre>
                )}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
