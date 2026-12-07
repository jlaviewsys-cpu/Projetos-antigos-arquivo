import { Link } from "wouter";
import { useListEmployees, useListCompanies } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Skeleton } from "@/components/shared";
import { formatCPF, formatCurrency, formatDate } from "@/lib/utils";
import { Plus, Users, Search, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { Input } from "@/components/ui/input";

export default function Funcionarios() {
  const [searchTerm, setSearchTerm] = useState("");
  const { data: employees, isLoading } = useListEmployees();
  const { data: companies } = useListCompanies();

  const getCompanyName = (id: number) => {
    return companies?.find(c => c.id === id)?.razaoSocial || "Empresa Desconhecida";
  };

  const filtered = employees?.filter(e => 
    e.nome.toLowerCase().includes(searchTerm.toLowerCase()) || 
    e.cpf.includes(searchTerm.replace(/\D/g, ""))
  );

  return (
    <div className="p-8 space-y-6">
      <PageHeader 
        title="Funcionários" 
        description="Gestão de cadastro e vínculos empregatícios" 
        actions={
          <Link href="/funcionarios/novo" className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2">
            <Plus className="mr-2 h-4 w-4" />
            Admitir Funcionário
          </Link>
        }
      />

      <div className="flex items-center gap-4 bg-card p-4 rounded-lg border shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Buscar por nome ou CPF..." 
            className="pl-9"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Funcionário</TableHead>
              <TableHead>Empresa</TableHead>
              <TableHead>Vínculo</TableHead>
              <TableHead>Admissão</TableHead>
              <TableHead className="text-right">Salário</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead className="text-right"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array(5).fill(0).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-10 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-6 w-20 rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24 ml-auto" /></TableCell>
                  <TableCell><Skeleton className="h-6 w-16 mx-auto rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-8 ml-auto" /></TableCell>
                </TableRow>
              ))
            ) : filtered?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <Users className="h-8 w-8 text-muted-foreground/50" />
                    <span>Nenhum funcionário encontrado</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filtered?.map((emp) => (
                <TableRow key={emp.id} className="cursor-pointer hover:bg-muted/50 transition-colors group">
                  <TableCell>
                    <div className="font-medium text-foreground">{emp.nome}</div>
                    <div className="text-xs font-mono text-muted-foreground">{formatCPF(emp.cpf)}</div>
                  </TableCell>
                  <TableCell className="text-sm">
                    {getCompanyName(emp.companyId)}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[10px] uppercase font-mono tracking-wider">
                      {emp.tipoContrato}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm font-mono text-muted-foreground">
                    {formatDate(emp.dataAdmissao)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    {formatCurrency(emp.salario)}
                  </TableCell>
                  <TableCell className="text-center">
                    <StatusBadge status={emp.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button asChild variant="ghost" size="icon" className="opacity-0 group-hover:opacity-100 transition-opacity">
                      <Link href={`/funcionarios/${emp.id}`}>
                        <ChevronRight className="h-4 w-4" />
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string, variant: "default"|"secondary"|"destructive"|"success"|"outline", className?: string }> = {
    ativo: { label: "Ativo", variant: "success" },
    inativo: { label: "Inativo", variant: "secondary" },
    afastado: { label: "Afastado", variant: "outline", className: "border-amber-500 text-amber-700 bg-amber-50 dark:bg-amber-950/30" },
    ferias: { label: "Férias", variant: "default", className: "bg-blue-500 hover:bg-blue-600" },
  };

  const config = map[status] || { label: status, variant: "secondary" };

  return (
    <Badge variant={config.variant} className={config.className}>
      {config.label}
    </Badge>
  );
}
