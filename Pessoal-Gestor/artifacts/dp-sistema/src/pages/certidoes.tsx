import { useState, useMemo, useEffect } from "react";
import { 
  useListCertidoes, 
  useCreateCertidao, 
  useUpdateCertidao, 
  useDeleteCertidao, 
  useListCompanies 
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Skeleton } from "@/components/shared";
import { formatDate } from "@/lib/utils";
import { FileCheck, Plus, Pencil, Trash2, ShieldX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useQueryClient } from "@tanstack/react-query";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { 
  CertidaoTipo, 
  CertidaoEsfera, 
  CertidaoStatus,
  type Certidao
} from "@workspace/api-client-react";

const TIPO_LABELS: Record<string, string> = {
  federal_receita_federal: "CND/CRF — Receita Federal",
  federal_tst: "CDT — Tribunal Superior do Trabalho",
  federal_fgts: "CRS — FGTS (Caixa Econômica)",
  estadual_sefaz: "CND Estadual — SEFAZ",
  estadual_tj: "Certidão — Tribunal de Justiça",
  municipal: "CND Municipal",
};

const ESFERA_SUGGESTION: Record<string, CertidaoEsfera> = {
  federal_receita_federal: "federal",
  federal_tst: "federal",
  federal_fgts: "federal",
  estadual_sefaz: "estadual",
  estadual_tj: "estadual",
  municipal: "municipal",
};

const ORGAO_SUGGESTION: Record<string, string> = {
  federal_receita_federal: "Receita Federal do Brasil",
  federal_tst: "Tribunal Superior do Trabalho",
  federal_fgts: "Caixa Econômica Federal",
  estadual_sefaz: "SEFAZ",
  estadual_tj: "Tribunal de Justiça",
  municipal: "",
};

const STATUS_LABELS: Record<string, string> = {
  negativa: "Negativa (Regular)",
  positiva: "Positiva (Com Débitos)",
  positiva_com_efeitos_negativos: "Positiva c/ Efeitos Negativos",
  aguardando: "Aguardando Emissão",
  vencida: "Vencida",
};

const STATUS_VARIANTS: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
  negativa: "success",
  positiva: "destructive",
  positiva_com_efeitos_negativos: "warning",
  aguardando: "secondary",
  vencida: "destructive",
};

export default function Certidoes() {
  const { data: companies } = useListCompanies();
  const { data: certidoes, isLoading } = useListCertidoes({});
  const queryClient = useQueryClient();
  const deleteCertidao = useDeleteCertidao();

  const [filterCompany, setFilterCompany] = useState<string>("");
  const [filterEsfera, setFilterEsfera] = useState<string>("");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCertidao, setEditingCertidao] = useState<Certidao | null>(null);

  const filteredCertidoes = useMemo(() => {
    if (!certidoes) return [];
    return certidoes.filter(c => {
      if (filterCompany && c.companyId.toString() !== filterCompany) return false;
      if (filterEsfera && c.esfera !== filterEsfera) return false;
      return true;
    });
  }, [certidoes, filterCompany, filterEsfera]);

  const handleDelete = (id: number) => {
    if (confirm("Tem certeza que deseja excluir esta certidão?")) {
      deleteCertidao.mutate({ id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["/api/certidoes"] });
        }
      });
    }
  };

  const openNewModal = () => {
    setEditingCertidao(null);
    setIsModalOpen(true);
  };

  const openEditModal = (certidao: Certidao) => {
    setEditingCertidao(certidao);
    setIsModalOpen(true);
  };

  const getValidadeStyle = (validade?: string | null) => {
    if (!validade) return "";
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const valDate = new Date(validade);
    valDate.setHours(0, 0, 0, 0); // normalize timezone differences for date-only comparison
    // Add timezone offset to display date properly
    valDate.setMinutes(valDate.getMinutes() + valDate.getTimezoneOffset());
    
    const diffTime = valDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays < 0) return "text-destructive font-bold";
    if (diffDays <= 30) return "text-amber-600 dark:text-amber-500 font-medium";
    return "";
  };

  return (
    <div className="p-8 space-y-6">
      <PageHeader 
        title="Certidões" 
        description="Certidões negativas e positivas por empresa" 
        actions={
          <Button onClick={openNewModal}>
            <Plus className="mr-2 h-4 w-4" />
            Nova Certidão
          </Button>
        }
      />

      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="w-full sm:w-64">
          <Label className="mb-2 block text-xs font-medium text-muted-foreground">Filtrar por Empresa</Label>
          <select 
            value={filterCompany}
            onChange={(e) => setFilterCompany(e.target.value)}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="">Todas as empresas</option>
            {companies?.map(c => <option key={c.id} value={c.id}>{c.razaoSocial}</option>)}
          </select>
        </div>
        <div className="w-full sm:w-48">
          <Label className="mb-2 block text-xs font-medium text-muted-foreground">Filtrar por Esfera</Label>
          <select 
            value={filterEsfera}
            onChange={(e) => setFilterEsfera(e.target.value)}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="">Todas as esferas</option>
            <option value="federal">Federal</option>
            <option value="estadual">Estadual</option>
            <option value="municipal">Municipal</option>
          </select>
        </div>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Empresa</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Órgão Emissor</TableHead>
              <TableHead>Nº Documento</TableHead>
              <TableHead>Emissão</TableHead>
              <TableHead>Validade</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array(3).fill(0).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-6 w-24 mx-auto rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-16 ml-auto" /></TableCell>
                </TableRow>
              ))
            ) : filteredCertidoes.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-12 text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <ShieldX className="h-8 w-8 text-muted-foreground/50" />
                    <span>Nenhuma certidão encontrada</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filteredCertidoes.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium text-sm">{c.companyNome}</TableCell>
                  <TableCell className="text-sm">
                    <span className="font-semibold block">{TIPO_LABELS[c.tipo] || c.tipo}</span>
                    <span className="text-xs text-muted-foreground uppercase">{c.esfera}</span>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{c.orgaoEmissor}</TableCell>
                  <TableCell className="text-sm font-mono">{c.numeroDocumento || "-"}</TableCell>
                  <TableCell className="text-sm">{formatDate(c.dataEmissao)}</TableCell>
                  <TableCell className={`text-sm ${getValidadeStyle(c.dataValidade)}`}>
                    {formatDate(c.dataValidade)}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant={STATUS_VARIANTS[c.status] || "secondary"} className="uppercase text-[10px]">
                      {STATUS_LABELS[c.status] || c.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => openEditModal(c)}>
                        <Pencil className="h-4 w-4 text-muted-foreground" />
                      </Button>
                      <Button variant="outline" size="icon" className="h-8 w-8 border-destructive/30 hover:bg-destructive/10 hover:text-destructive" onClick={() => handleDelete(c.id)} disabled={deleteCertidao.isPending}>
                        <Trash2 className="h-4 w-4 text-destructive/70" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      <CertidaoModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        companies={companies || []} 
        certidao={editingCertidao} 
      />
    </div>
  );
}

function CertidaoModal({ 
  isOpen, 
  onClose, 
  companies, 
  certidao 
}: { 
  isOpen: boolean; 
  onClose: () => void; 
  companies: any[]; 
  certidao: Certidao | null; 
}) {
  const queryClient = useQueryClient();
  const createCert = useCreateCertidao();
  const updateCert = useUpdateCertidao();

  const [companyId, setCompanyId] = useState("");
  const [tipo, setTipo] = useState<string>("");
  const [esfera, setEsfera] = useState<string>("");
  const [orgaoEmissor, setOrgaoEmissor] = useState("");
  const [status, setStatus] = useState<string>("aguardando");
  const [numeroDocumento, setNumeroDocumento] = useState("");
  const [dataEmissao, setDataEmissao] = useState("");
  const [dataValidade, setDataValidade] = useState("");
  const [observacoes, setObservacoes] = useState("");

  useEffect(() => {
    if (isOpen) {
      if (certidao) {
        setCompanyId(certidao.companyId.toString());
        setTipo(certidao.tipo);
        setEsfera(certidao.esfera);
        setOrgaoEmissor(certidao.orgaoEmissor);
        setStatus(certidao.status);
        setNumeroDocumento(certidao.numeroDocumento || "");
        setDataEmissao(certidao.dataEmissao || "");
        setDataValidade(certidao.dataValidade || "");
        setObservacoes(certidao.observacoes || "");
      } else {
        setCompanyId("");
        setTipo("");
        setEsfera("");
        setOrgaoEmissor("");
        setStatus("aguardando");
        setNumeroDocumento("");
        setDataEmissao("");
        setDataValidade("");
        setObservacoes("");
      }
    }
  }, [isOpen, certidao]);

  const handleTipoChange = (newTipo: string) => {
    setTipo(newTipo);
    if (ESFERA_SUGGESTION[newTipo]) {
      setEsfera(ESFERA_SUGGESTION[newTipo]);
    }
    if (ORGAO_SUGGESTION[newTipo] !== undefined) {
      setOrgaoEmissor(ORGAO_SUGGESTION[newTipo]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!companyId || !tipo || !esfera || !orgaoEmissor || !status) {
      alert("Preencha todos os campos obrigatórios");
      return;
    }

    const payload = {
      companyId: Number(companyId),
      tipo: tipo as CertidaoTipo,
      esfera: esfera as CertidaoEsfera,
      orgaoEmissor,
      status: status as CertidaoStatus,
      numeroDocumento: numeroDocumento || undefined,
      dataEmissao: dataEmissao || undefined,
      dataValidade: dataValidade || undefined,
      observacoes: observacoes || undefined,
    };

    if (certidao) {
      updateCert.mutate({
        id: certidao.id,
        data: payload
      }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["/api/certidoes"] });
          onClose();
        }
      });
    } else {
      createCert.mutate({
        data: payload
      }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["/api/certidoes"] });
          onClose();
        }
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{certidao ? "Editar Certidão" : "Nova Certidão"}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-4">
            <div className="col-span-2">
              <Label htmlFor="companyId">Empresa *</Label>
              <select 
                id="companyId"
                value={companyId}
                onChange={e => setCompanyId(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring mt-1"
                required
              >
                <option value="">Selecione a empresa...</option>
                {companies.map(c => <option key={c.id} value={c.id}>{c.razaoSocial}</option>)}
              </select>
            </div>
            
            <div className="col-span-2 sm:col-span-1">
              <Label htmlFor="tipo">Tipo de Certidão *</Label>
              <select 
                id="tipo"
                value={tipo}
                onChange={e => handleTipoChange(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring mt-1"
                required
              >
                <option value="">Selecione o tipo...</option>
                {Object.entries(TIPO_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <Label htmlFor="esfera">Esfera *</Label>
              <select 
                id="esfera"
                value={esfera}
                onChange={e => setEsfera(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring mt-1"
                required
              >
                <option value="">Selecione...</option>
                <option value="federal">Federal</option>
                <option value="estadual">Estadual</option>
                <option value="municipal">Municipal</option>
              </select>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <Label htmlFor="orgaoEmissor">Órgão Emissor *</Label>
              <Input 
                id="orgaoEmissor" 
                value={orgaoEmissor}
                onChange={e => setOrgaoEmissor(e.target.value)}
                className="mt-1" 
                required 
              />
            </div>

            <div className="col-span-2 sm:col-span-1">
              <Label htmlFor="status">Status *</Label>
              <select 
                id="status"
                value={status}
                onChange={e => setStatus(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring mt-1"
                required
              >
                {Object.entries(STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <Label htmlFor="numeroDocumento">Número do Documento</Label>
              <Input 
                id="numeroDocumento" 
                value={numeroDocumento}
                onChange={e => setNumeroDocumento(e.target.value)}
                className="mt-1 font-mono text-sm" 
              />
            </div>
            
            <div className="col-span-2 sm:col-span-1 grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="dataEmissao">Emissão</Label>
                <Input 
                  id="dataEmissao" 
                  type="date" 
                  value={dataEmissao}
                  onChange={e => setDataEmissao(e.target.value)}
                  className="mt-1 text-sm" 
                />
              </div>
              <div>
                <Label htmlFor="dataValidade">Validade</Label>
                <Input 
                  id="dataValidade" 
                  type="date" 
                  value={dataValidade}
                  onChange={e => setDataValidade(e.target.value)}
                  className="mt-1 text-sm" 
                />
              </div>
            </div>

            <div className="col-span-2">
              <Label htmlFor="observacoes">Observações</Label>
              <Textarea 
                id="observacoes" 
                value={observacoes}
                onChange={e => setObservacoes(e.target.value)}
                className="mt-1 min-h-[80px]" 
                placeholder="Detalhes sobre a certidão, parcelamentos ou débitos..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={createCert.isPending || updateCert.isPending}>
              {certidao ? "Salvar Alterações" : "Adicionar Certidão"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}