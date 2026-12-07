import { useGetDashboardSummary } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, Skeleton } from "@/components/shared";
import { formatCurrency, formatDate, formatCompetencia } from "@/lib/utils";
import { Building2, Users, FileText, Landmark, Calculator, AlertCircle, FileSpreadsheet, CheckCircle2, ShieldAlert, Umbrella } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useListCertidoes } from "@workspace/api-client-react";
import { useMemo } from "react";

export default function Dashboard() {
  const { data: summary, isLoading, error } = useGetDashboardSummary({});
  const { data: certidoes } = useListCertidoes({});

  const expiringCertsGroups = useMemo(() => {
    if (!certidoes) return [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const expiring = certidoes.filter(cert => {
      if (!cert.dataValidade) return false;
      const valDate = new Date(cert.dataValidade);
      valDate.setHours(0, 0, 0, 0);
      valDate.setMinutes(valDate.getMinutes() + valDate.getTimezoneOffset());
      
      const diffTime = valDate.getTime() - today.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays <= 30 && cert.status !== 'negativa' && cert.status !== 'positiva' && cert.status !== 'positiva_com_efeitos_negativos'; 
    });

    const expiredOrExpiring = certidoes.filter(cert => {
      if (!cert.dataValidade) return false;
      const valDate = new Date(cert.dataValidade);
      valDate.setHours(0, 0, 0, 0);
      valDate.setMinutes(valDate.getMinutes() + valDate.getTimezoneOffset());
      
      const diffTime = valDate.getTime() - today.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays <= 30;
    }).map(cert => {
      const valDate = new Date(cert.dataValidade!);
      valDate.setHours(0, 0, 0, 0);
      valDate.setMinutes(valDate.getMinutes() + valDate.getTimezoneOffset());
      const diffTime = valDate.getTime() - today.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return {
        ...cert,
        diasParaVencer: diffDays,
        vencida: diffDays < 0,
      };
    });

    const groups: Record<number, { companyNome: string; certs: typeof expiredOrExpiring }> = {};
    expiredOrExpiring.forEach(cert => {
      if (!groups[cert.companyId]) {
        groups[cert.companyId] = { companyNome: cert.companyNome, certs: [] };
      }
      groups[cert.companyId].certs.push(cert);
    });
    return Object.values(groups);
  }, [certidoes]);

  if (isLoading) {
    return (
      <div className="p-8 space-y-6">
        <PageHeader title="Painel Inicial" description="Carregando dados..." />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="p-8">
        <PageHeader title="Painel Inicial" />
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="pt-6 text-destructive flex items-center gap-2">
            <AlertCircle className="h-5 w-5" />
            Não foi possível carregar os dados do painel.
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-8">
      <PageHeader 
        title="Painel Inicial" 
        description="Resumo geral das operações de departamento pessoal" 
      />

      {summary.certificadosAlerta && summary.certificadosAlerta.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-lg p-4 flex gap-3 text-sm text-amber-800 dark:text-amber-300 shadow-sm">
          <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="w-full">
            <strong className="block mb-2 text-base">Atenção: Certificados Digitais A1 Vencidos ou a Vencer</strong>
            <div className="space-y-2">
              {summary.certificadosAlerta.map((cert) => (
                <div key={cert.companyId} className="flex flex-col sm:flex-row sm:items-center justify-between bg-white/50 dark:bg-black/20 p-2 rounded border border-amber-100 dark:border-amber-900/50">
                  <span className="font-medium">{cert.companyNome}</span>
                  <div className="flex items-center gap-2 mt-1 sm:mt-0">
                    <span className="text-xs opacity-80">Validade: {formatDate(cert.validade)}</span>
                    <Badge variant={cert.vencido ? "destructive" : "outline"} className={!cert.vencido ? "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-900 dark:text-amber-400 dark:border-amber-700" : ""}>
                      {cert.vencido ? `Vencido há ${Math.abs(cert.diasParaVencer)} dias` : `Vence em ${cert.diasParaVencer} dias`}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {summary.feriasAlerta && summary.feriasAlerta.length > 0 && (
        <div className="bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900 rounded-lg p-4 flex gap-3 text-sm text-orange-800 dark:text-orange-300 shadow-sm">
          <Umbrella className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="w-full">
            <strong className="block mb-2 text-base">Atenção: Férias Vencidas ou a Vencer</strong>
            <div className="space-y-2">
              {summary.feriasAlerta.map((feria) => (
                <div key={feria.vacationId} className="flex flex-col sm:flex-row sm:items-center justify-between bg-white/50 dark:bg-black/20 p-2 rounded border border-orange-100 dark:border-orange-900/50">
                  <div>
                    <span className="font-medium">{feria.employeeNome}</span>
                    <span className="text-xs ml-2 opacity-80 block sm:inline">({feria.companyNome})</span>
                  </div>
                  <div className="flex items-center gap-2 mt-1 sm:mt-0">
                    <span className="text-xs opacity-80">Limite: {formatDate(feria.limiteConcessivo)}</span>
                    <Badge variant={feria.vencida ? "destructive" : "outline"} className={!feria.vencida ? "bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-900 dark:text-orange-400 dark:border-orange-700" : ""}>
                      {feria.vencida ? `Vencido há ${Math.abs(feria.diasParaVencer)} dias` : `Vence em ${feria.diasParaVencer} dias`}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {expiringCertsGroups && expiringCertsGroups.length > 0 && (
        <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-lg p-4 flex gap-3 text-sm text-rose-800 dark:text-rose-300 shadow-sm">
          <FileText className="h-5 w-5 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
          <div className="w-full">
            <strong className="block mb-2 text-base">Atenção: Certidões Negativas Vencidas ou a Vencer em 30 dias</strong>
            <div className="space-y-3">
              {expiringCertsGroups.map((group) => (
                <div key={group.companyNome} className="space-y-1">
                  <h4 className="font-semibold text-rose-900 dark:text-rose-200">{group.companyNome}</h4>
                  <div className="space-y-1.5">
                    {group.certs.map((cert) => (
                      <div key={cert.id} className="flex flex-col sm:flex-row sm:items-center justify-between bg-white/50 dark:bg-black/20 p-2 rounded border border-rose-100 dark:border-rose-900/50">
                        <div className="flex flex-col">
                          <span className="font-medium text-xs">{cert.tipo.replace(/_/g, ' ').toUpperCase()}</span>
                          <span className="text-[10px] opacity-80">{cert.orgaoEmissor}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-1 sm:mt-0">
                          <span className="text-xs opacity-80">Validade: {formatDate(cert.dataValidade)}</span>
                          <Badge variant={cert.vencida ? "destructive" : "outline"} className={!cert.vencida ? "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-900 dark:text-amber-400 dark:border-amber-700" : ""}>
                            {cert.vencida ? `Vencida há ${Math.abs(cert.diasParaVencer)} dias` : `Vence em ${cert.diasParaVencer} dias`}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Empresas Ativas</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.totalEmpresas}</div>
            <p className="text-xs text-muted-foreground mt-1">Matrizes e filiais cadastradas</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Funcionários</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.totalFuncionariosAtivos}</div>
            <p className="text-xs text-muted-foreground mt-1">Registros ativos na competência</p>
          </CardContent>
        </Card>

        <Card className={summary.guiasPendentes > 0 ? "border-amber-500/50 bg-amber-50/50 dark:bg-amber-950/20" : ""}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Guias Pendentes</CardTitle>
            <Landmark className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.guiasPendentes}</div>
            <p className="text-xs text-muted-foreground mt-1">Aguardando geração/transmissão</p>
          </CardContent>
        </Card>

        <Card className={summary.eventosEsocialPendentes > 0 ? "border-amber-500/50 bg-amber-50/50 dark:bg-amber-950/20" : ""}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Eventos eSocial</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.eventosEsocialPendentes}</div>
            <p className="text-xs text-muted-foreground mt-1">Lotes pendentes de envio</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Calculator className="h-5 w-5 text-primary" />
              Situação da Folha
            </CardTitle>
            <CardDescription>Status do processamento mensal</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-center">
            {summary.folhaAbertaId ? (
              <div className="rounded-lg border border-primary/20 bg-primary/5 p-6 text-center space-y-2">
                <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 mb-2">Em Processamento</Badge>
                <div className="text-3xl font-bold tracking-tighter">
                  {formatCompetencia(summary.folhaAbertaCompetencia || "")}
                </div>
                <p className="text-sm text-muted-foreground">Folha de pagamento atual encontra-se aberta para lançamentos.</p>
              </div>
            ) : (
              <div className="rounded-lg border border-border border-dashed p-6 text-center space-y-2">
                <CheckCircle2 className="h-8 w-8 text-success mx-auto mb-2" />
                <div className="text-lg font-medium text-foreground">Nenhuma folha em aberto</div>
                <p className="text-sm text-muted-foreground">Todas as competências anteriores foram encerradas.</p>
              </div>
            )}
            
            <div className="mt-6 pt-6 border-t flex justify-between items-center text-sm">
              <span className="text-muted-foreground">Folhas fechadas no ano:</span>
              <span className="font-semibold">{summary.totalFolhasFechadas}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-primary" />
              Últimas Guias Geradas
            </CardTitle>
            <CardDescription>Obrigações acessórias recentes</CardDescription>
          </CardHeader>
          <CardContent>
            {summary.ultimasGuias && summary.ultimasGuias.length > 0 ? (
              <div className="space-y-4">
                {summary.ultimasGuias.map(guia => (
                  <div key={guia.id} className="flex items-center justify-between p-3 rounded-md border bg-card hover:bg-muted/50 transition-colors">
                    <div className="space-y-1">
                      <div className="font-medium text-sm flex items-center gap-2">
                        {guia.tipo === 'dctfweb' ? 'DCTFWeb (INSS)' : guia.tipo === 'fgts_digital' ? 'FGTS Digital' : guia.tipo === 'seguro_desemprego' ? 'Seguro-Desemprego' : String(guia.tipo).replace('_', ' ')}
                        <Badge variant="outline" className="text-[10px] uppercase font-mono">{formatCompetencia(guia.competencia)}</Badge>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Vencimento: {formatDate(guia.dataVencimento)}
                      </div>
                    </div>
                    <div className="text-right space-y-1">
                      <div className="font-mono font-medium text-sm">
                        {formatCurrency(guia.valor)}
                      </div>
                      <Badge variant={guia.status === 'transmitida' ? 'success' : 'secondary'} className="text-[10px]">
                        {guia.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground text-sm">
                Nenhuma guia recente encontrada.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
