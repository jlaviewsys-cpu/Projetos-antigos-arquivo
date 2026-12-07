import { useGetMe, useListTimeEntries, useListBenefits, getListTimeEntriesQueryKey, getListBenefitsQueryKey } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PageHeader, Skeleton } from "@/components/shared";
import { formatCurrency, formatCPF } from "@/lib/utils";
import { Monitor, Calculator, Heart, Inbox, AlertTriangle, ShieldCheck } from "lucide-react";
import { Empty, EmptyTitle, EmptyDescription, EmptyMedia } from "@/components/ui/empty";

export default function Portal() {
  const { data: user, isLoading: userLoading } = useGetMe();
  
  const isLinked = !!user?.employeeId;

  // Só busca dados se estiver linkado
  const now = new Date();
  const competenciaAtual = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const employeeId = user?.employeeId ?? undefined;

  const { data: ponto, isLoading: pontoLoading } = useListTimeEntries(
    { employeeId, competencia: competenciaAtual },
    { query: { enabled: isLinked, queryKey: getListTimeEntriesQueryKey({ employeeId, competencia: competenciaAtual }) } }
  );

  const { data: beneficios, isLoading: beneficiosLoading } = useListBenefits(
    { employeeId },
    { query: { enabled: isLinked, queryKey: getListBenefitsQueryKey({ employeeId }) } }
  );

  if (userLoading) {
    return <div className="p-8"><Skeleton className="h-12 w-1/3 mb-8" /><div className="grid gap-6 md:grid-cols-3"><Skeleton className="h-32" /><Skeleton className="h-32" /><Skeleton className="h-32" /></div></div>;
  }

  if (!isLinked) {
    return (
      <div className="p-8 max-w-4xl mx-auto h-full flex flex-col">
        <PageHeader title="Portal do Servidor" />
        <div className="flex-1 flex items-center justify-center pt-12">
          <Empty className="border-border bg-card">
            <EmptyMedia className="bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-500">
              <AlertTriangle className="h-6 w-6" />
            </EmptyMedia>
            <EmptyTitle>Acesso não vinculado</EmptyTitle>
            <EmptyDescription className="max-w-md mx-auto text-center mt-2">
              Seu usuário de acesso ({user?.email}) ainda não está vinculado a um cadastro de funcionário no sistema de Departamento Pessoal.
              <br/><br/>
              Entre em contato com o setor de RH informando seu CPF para liberação das funcionalidades do Portal do Servidor.
            </EmptyDescription>
          </Empty>
        </div>
      </div>
    );
  }

  const horasTrabalhadas = ponto?.reduce((acc, curr) => acc + (curr.horasTrabalhadas || 0), 0) || 0;
  const hFormat = Math.floor(horasTrabalhadas);
  const mFormat = Math.round((horasTrabalhadas - hFormat) * 60);

  const beneficiosAtivos = beneficios?.filter(b => b.ativo) || [];
  const totalBeneficios = beneficiosAtivos.reduce((acc, b) => acc + b.valor, 0);

  return (
    <div className="p-8 space-y-8 max-w-6xl mx-auto">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Olá, {user?.nome.split(' ')[0]}</h1>
          <p className="text-muted-foreground mt-1 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-success" />
            Acesso verificado • Matrícula #{user?.employeeId}
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Link href="/folha">
          <Card className="hover:border-primary/50 transition-colors cursor-pointer group">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Contracheque</CardTitle>
              <Calculator className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold font-mono">Disponível</div>
              <p className="text-xs text-muted-foreground mt-1">Acessar holerites mensais</p>
            </CardContent>
          </Card>
        </Link>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Ponto Mês Atual</CardTitle>
            <Monitor className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {pontoLoading ? <Skeleton className="h-8 w-24" /> : (
              <>
                <div className="text-2xl font-bold">{hFormat}h {mFormat}m</div>
                <p className="text-xs text-muted-foreground mt-1">{ponto?.length || 0} dias registrados</p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Benefícios Ativos</CardTitle>
            <Heart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {beneficiosLoading ? <Skeleton className="h-8 w-24" /> : (
              <>
                <div className="text-2xl font-bold">{beneficiosAtivos.length}</div>
                <p className="text-xs text-muted-foreground mt-1">{formatCurrency(totalBeneficios)} custo empresa</p>
              </>
            )}
          </CardContent>
        </Card>

        <Link href="/requerimentos">
          <Card className="hover:border-primary/50 transition-colors cursor-pointer group">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Requerimentos</CardTitle>
              <Inbox className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">Protocolar</div>
              <p className="text-xs text-muted-foreground mt-1">Atestados, Férias, etc.</p>
            </CardContent>
          </Card>
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="col-span-1 border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">Mural de Avisos</CardTitle>
            <CardDescription>Comunicados do RH</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border bg-blue-50/50 dark:bg-blue-900/10 p-4">
              <h4 className="font-medium text-blue-900 dark:text-blue-200 text-sm">Fechamento da Folha</h4>
              <p className="text-xs text-blue-800/80 dark:text-blue-300/80 mt-1">O prazo para envio de atestados médicos da competência atual encerra no dia 20. Lançamentos via aba Requerimentos.</p>
            </div>
            <div className="rounded-lg border bg-slate-50 p-4">
              <h4 className="font-medium text-slate-900 text-sm">Atualização Cadastral</h4>
              <p className="text-xs text-slate-500 mt-1">Mantenha seu endereço e dependentes sempre atualizados para fins de eSocial e Imposto de Renda.</p>
            </div>
          </CardContent>
        </Card>

        <Card className="col-span-1 border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">Links Úteis</CardTitle>
            <CardDescription>Acesso rápido a sistemas externos</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              <li>
                <a href="#" className="flex items-center p-2 rounded-md hover:bg-slate-100 transition-colors text-sm text-slate-700 font-medium">
                  <div className="w-8 h-8 rounded bg-primary/10 text-primary flex items-center justify-center mr-3">
                    Gov
                  </div>
                  Portal gov.br / SouGov
                </a>
              </li>
              <li>
                <a href="#" className="flex items-center p-2 rounded-md hover:bg-slate-100 transition-colors text-sm text-slate-700 font-medium">
                  <div className="w-8 h-8 rounded bg-blue-100 text-blue-700 flex items-center justify-center mr-3">
                    IR
                  </div>
                  Declaração IRPF (Receita Federal)
                </a>
              </li>
              <li>
                <a href="#" className="flex items-center p-2 rounded-md hover:bg-slate-100 transition-colors text-sm text-slate-700 font-medium">
                  <div className="w-8 h-8 rounded bg-green-100 text-green-700 flex items-center justify-center mr-3">
                    Un
                  </div>
                  Portal Unimed (Plano de Saúde)
                </a>
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}