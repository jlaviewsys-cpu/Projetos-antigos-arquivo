import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, Router as WouterRouter, useLocation } from 'wouter';
import { Shell } from '@/components/layout';
import { useGetMe, getGetMeQueryKey } from '@workspace/api-client-react';

// Paginas originais
import Dashboard from '@/pages/dashboard';
import Empresas from '@/pages/empresas';
import Departamentos from '@/pages/departamentos';
import Cargos from '@/pages/cargos';
import Funcionarios from '@/pages/funcionarios';
import FuncionarioDetalhe from '@/pages/funcionario-detalhe';
import Rescisao from '@/pages/rescisao';
import Folha from '@/pages/folha';
import FolhaDetalhe from '@/pages/folha-detalhe';
import Holerite from '@/pages/holerite';
import HoleritesLote from '@/pages/holerites-lote';
import FolhaRelatorios from '@/pages/folha-relatorios';
import Tabelas from '@/pages/tabelas';
import Guias from '@/pages/guias';
import Esocial from '@/pages/esocial';
import Certidoes from '@/pages/certidoes';
import Ferias from '@/pages/ferias';
import DecimoTerceiro from '@/pages/decimo-terceiro';

// Novas paginas
import Login from '@/pages/login';
import Ponto from '@/pages/ponto';
import Beneficios from '@/pages/beneficios';
import Requerimentos from '@/pages/requerimentos';
import Portal from '@/pages/portal';
import Documentos from '@/pages/documentos';
import Sst from '@/pages/sst';
import Capacitacao from '@/pages/capacitacao';
import Usuarios from '@/pages/usuarios';
import Auditoria from '@/pages/auditoria';
import IntegracaoContabil from '@/pages/integracao-contabil';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: false,
    },
  },
});

function ProtectedRouter() {
  const { data: user, isLoading, error } = useGetMe({
    query: {
      retry: false,
      queryKey: getGetMeQueryKey(),
    }
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent"></div>
          <p className="text-sm font-medium text-slate-500">Carregando sistema...</p>
        </div>
      </div>
    );
  }

  if (error || !user) {
    return (
      <Switch>
        <Route path="/login" component={Login} />
        <Route>
          <Login />
        </Route>
      </Switch>
    );
  }

  return (
    <Shell>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/empresas" component={Empresas} />
        <Route path="/departamentos" component={Departamentos} />
        <Route path="/cargos" component={Cargos} />
        <Route path="/funcionarios" component={Funcionarios} />
        <Route path="/funcionarios/:id" component={FuncionarioDetalhe} />
        <Route path="/funcionarios/:id/rescisao" component={Rescisao} />
        <Route path="/folha" component={Folha} />
        <Route path="/folha/:id" component={FolhaDetalhe} />
        <Route path="/folha/:id/holerite/:holeriteId" component={Holerite} />
        <Route path="/folha/:id/holerites" component={HoleritesLote} />
        <Route path="/folha/:id/relatorios" component={FolhaRelatorios} />
        <Route path="/decimo-terceiro" component={DecimoTerceiro} />
        <Route path="/ferias" component={Ferias} />
        <Route path="/tabelas" component={Tabelas} />
        <Route path="/guias" component={Guias} />
        <Route path="/certidoes" component={Certidoes} />
        <Route path="/esocial" component={Esocial} />
        
        {/* Novas rotas */}
        <Route path="/ponto" component={Ponto} />
        <Route path="/beneficios" component={Beneficios} />
        <Route path="/requerimentos" component={Requerimentos} />
        <Route path="/portal" component={Portal} />
        <Route path="/documentos" component={Documentos} />
        <Route path="/sst" component={Sst} />
        <Route path="/capacitacao" component={Capacitacao} />
        <Route path="/usuarios" component={user.perfil === "admin" ? Usuarios : NotFound} />
        <Route path="/auditoria" component={user.perfil === "admin" ? Auditoria : NotFound} />
        <Route path="/integracao-contabil" component={IntegracaoContabil} />

        <Route component={NotFound} />
      </Switch>
    </Shell>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL?.replace(/\/$/, '') || ""}>
          <ProtectedRouter />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
