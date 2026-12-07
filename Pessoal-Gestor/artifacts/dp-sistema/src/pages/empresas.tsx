import { useState } from "react";
import { useListCompanies, useCreateCompany, useUpdateCompany, useDeleteCompany, useUploadCertificadoA1, useDeleteCertificadoA1, type Company } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Skeleton } from "@/components/shared";
import { formatCNPJ, formatDate } from "@/lib/utils";
import { Plus, Trash2, Edit2, Building2, AlertTriangle, ShieldCheck, UploadCloud, CheckCircle2, XCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { getListCompaniesQueryKey } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { useUpload } from "@workspace/object-storage-web";

export default function Empresas() {
  const { data: companies, isLoading } = useListCompanies();
  const queryClient = useQueryClient();
  const deleteCompany = useDeleteCompany();

  const [isCreating, setIsCreating] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);

  const handleDelete = (id: number) => {
    if (confirm("Tem certeza que deseja remover esta empresa?")) {
      deleteCompany.mutate({ id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCompaniesQueryKey() });
        }
      });
    }
  };

  const getCertificadoStatus = (validade: string | null | undefined) => {
    if (!validade) return { text: "Não cadastrado", variant: "secondary" as const, alert: false };
    const date = new Date(validade);
    const today = new Date();
    const diffTime = date.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return { text: `Vencido (${formatDate(validade)})`, variant: "destructive" as const, alert: true };
    if (diffDays <= 30) return { text: `Vence em ${diffDays} dias (${formatDate(validade)})`, variant: "destructive" as const, alert: true };
    return { text: `Válido até ${formatDate(validade)}`, variant: "outline" as const, alert: false };
  };

  return (
    <div className="p-8 space-y-6">
      <PageHeader 
        title="Empresas" 
        description="Gestão de matrizes e filiais" 
        actions={
          <Button onClick={() => { setIsCreating(true); setEditingCompany(null); }} data-testid="button-new-company">
            <Plus className="mr-2 h-4 w-4" />
            Nova Empresa
          </Button>
        }
      />

      {(isCreating || editingCompany) && (
        <Card className="mb-6 border-primary/20 shadow-md">
          <CardHeader className="bg-primary/5 pb-4 border-b">
            <CardTitle className="text-lg">{editingCompany ? "Editar Empresa" : "Cadastrar Nova Empresa"}</CardTitle>
            <CardDescription>{editingCompany ? "Atualize os dados do estabelecimento" : "Preencha os dados do estabelecimento"}</CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <CompanyForm 
              company={editingCompany} 
              onCancel={() => { setIsCreating(false); setEditingCompany(null); }} 
            />
          </CardContent>
        </Card>
      )}

      <Card>
        <div className="rounded-md border-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="w-[80px]">ID</TableHead>
                <TableHead>Razão Social</TableHead>
                <TableHead>CNPJ</TableHead>
                <TableHead>Regime Tributário</TableHead>
                <TableHead>Certificado A1</TableHead>
                <TableHead>Cidade/UF</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array(3).fill(0).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-4 w-8" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-8 w-16 ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : companies?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    <div className="flex flex-col items-center gap-2">
                      <Building2 className="h-8 w-8 text-muted-foreground/50" />
                      <span>Nenhuma empresa cadastrada</span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                companies?.map((company) => {
                  const certStatus = getCertificadoStatus(company.certificadoA1Validade);
                  return (
                  <TableRow key={company.id}>
                    <TableCell className="font-mono text-xs text-muted-foreground">{company.id}</TableCell>
                    <TableCell className="font-medium">
                      <div>{company.razaoSocial}</div>
                      {company.nomeFantasia && <div className="text-xs text-muted-foreground font-normal">{company.nomeFantasia}</div>}
                    </TableCell>
                    <TableCell className="font-mono text-sm">{formatCNPJ(company.cnpj)}</TableCell>
                    <TableCell>
                      <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-700/10 dark:bg-blue-900/20 dark:text-blue-400">
                        {company.regimeTributario.toUpperCase()}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={certStatus.variant} className={`text-[10px] ${certStatus.alert ? 'bg-amber-100 text-amber-800 hover:bg-amber-100 border-amber-300 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800' : ''}`}>
                        {certStatus.text}
                      </Badge>
                    </TableCell>
                    <TableCell>{company.cidade}/{company.estado}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8 text-muted-foreground hover:text-primary"
                          onClick={() => { setEditingCompany(company); setIsCreating(false); }}
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          onClick={() => handleDelete(company.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )})
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}

function CompanyForm({ company, onCancel }: { company: Company | null, onCancel: () => void }) {
  const queryClient = useQueryClient();
  const createCompany = useCreateCompany();
  const updateCompany = useUpdateCompany();
  // Depois de criar uma empresa nova, guardamos o registro criado para liberar
  // a seção de certificado (que exige um id de empresa já existente).
  const [justCreated, setJustCreated] = useState<Company | null>(null);

  const isEditing = !!company;
  const activeCompany = company ?? justCreated;
  const isPending = createCompany.isPending || updateCompany.isPending;

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    const payload = {
      razaoSocial: formData.get("razaoSocial") as string,
      nomeFantasia: formData.get("nomeFantasia") as string || undefined,
      cnpj: formData.get("cnpj") as string,
      inscricaoEstadual: formData.get("ie") as string || undefined,
      regimeTributario: formData.get("regime") as string,
      endereco: formData.get("endereco") as string,
      cidade: formData.get("cidade") as string,
      estado: formData.get("estado") as string,
      cep: formData.get("cep") as string,
      telefone: formData.get("telefone") as string || undefined,
      email: formData.get("email") as string || undefined,
      certificadoA1Observacoes: formData.get("certificadoA1Observacoes") as string || undefined,
    };

    if (isEditing && company.id) {
      updateCompany.mutate({
        id: company.id,
        data: payload
      }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCompaniesQueryKey() });
          onCancel();
        }
      });
    } else {
      createCompany.mutate({
        data: payload
      }, {
        onSuccess: (created) => {
          queryClient.invalidateQueries({ queryKey: getListCompaniesQueryKey() });
          setJustCreated(created);
        }
      });
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="razaoSocial">Razão Social *</Label>
          <Input id="razaoSocial" name="razaoSocial" required placeholder="Nome oficial da empresa" defaultValue={company?.razaoSocial} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="nomeFantasia">Nome Fantasia</Label>
          <Input id="nomeFantasia" name="nomeFantasia" placeholder="Nome comercial" defaultValue={company?.nomeFantasia || ''} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="cnpj">CNPJ *</Label>
          <Input id="cnpj" name="cnpj" required placeholder="Apenas números" maxLength={14} className="font-mono" defaultValue={company?.cnpj} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ie">Inscrição Estadual</Label>
          <Input id="ie" name="ie" className="font-mono" defaultValue={company?.inscricaoEstadual || ''} />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="regime">Regime Tributário *</Label>
          <select 
            id="regime" 
            name="regime" 
            required 
            defaultValue={company?.regimeTributario || ""}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <option value="">Selecione um regime</option>
            <option value="simples">Simples Nacional</option>
            <option value="lucro_presumido">Lucro Presumido</option>
            <option value="lucro_real">Lucro Real</option>
          </select>
        </div>
      </div>

      <div className="pt-4 border-t">
        <h4 className="text-sm font-medium text-muted-foreground mb-4">Endereço e Contato</h4>
        <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="cep">CEP *</Label>
            <Input id="cep" name="cep" required defaultValue={company?.cep} />
          </div>
          <div className="space-y-2 md:col-span-4">
            <Label htmlFor="endereco">Logradouro *</Label>
            <Input id="endereco" name="endereco" required defaultValue={company?.endereco} />
          </div>
          <div className="space-y-2 md:col-span-4">
            <Label htmlFor="cidade">Cidade *</Label>
            <Input id="cidade" name="cidade" required defaultValue={company?.cidade} />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="estado">Estado (UF) *</Label>
            <Input id="estado" name="estado" required maxLength={2} className="uppercase" defaultValue={company?.estado} />
          </div>
          <div className="space-y-2 md:col-span-3">
            <Label htmlFor="telefone">Telefone</Label>
            <Input id="telefone" name="telefone" defaultValue={company?.telefone || ''} />
          </div>
          <div className="space-y-2 md:col-span-3">
            <Label htmlFor="email">E-mail</Label>
            <Input id="email" name="email" type="email" defaultValue={company?.email || ''} />
          </div>
        </div>
      </div>

      <div className="pt-4 border-t">
        <Label htmlFor="certificadoA1Observacoes">Observações sobre o certificado</Label>
        <Input id="certificadoA1Observacoes" name="certificadoA1Observacoes" placeholder="Ex: emitido pela Certisign, AC responsável, etc." defaultValue={company?.certificadoA1Observacoes || ''} className="mt-2" />
      </div>

      <div className="flex justify-end gap-3 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>{activeCompany ? "Concluir" : "Cancelar"}</Button>
        {!(justCreated) && (
          <Button type="submit" disabled={isPending}>
            {isPending ? "Salvando..." : (isEditing ? "Atualizar Empresa" : "Salvar Empresa")}
          </Button>
        )}
      </div>

      <div className="pt-4 border-t">
        <h4 className="text-sm font-medium text-muted-foreground mb-4 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4" />
          Certificado Digital A1 (transmissão real ao eSocial)
        </h4>
        {activeCompany ? (
          <CertificadoA1Section company={activeCompany} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Salve a empresa primeiro para cadastrar o certificado digital A1.
          </p>
        )}
      </div>
    </form>
  );
}

function CertificadoA1Section({ company }: { company: Company }) {
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [senha, setSenha] = useState("");
  const [ambiente, setAmbiente] = useState<"restrita" | "producao">(
    (company.certificadoA1Ambiente as "restrita" | "producao") || "restrita",
  );
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  const upload = useUpload({
    onError: (err) => setErro(err.message),
  });
  const uploadCertificado = useUploadCertificadoA1();
  const deleteCertificado = useDeleteCertificadoA1();

  const configurado = company.certificadoA1Configurado;

  const handleUpload = async () => {
    if (!file || !senha) {
      setErro("Selecione o arquivo .pfx e informe a senha do certificado.");
      return;
    }
    setErro(null);
    setSucesso(null);

    const uploadResult = await upload.uploadFile(file);
    if (!uploadResult) {
      return;
    }

    uploadCertificado.mutate(
      {
        id: company.id,
        data: { objectPath: uploadResult.objectPath, senha, ambiente },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCompaniesQueryKey() });
          setSucesso("Certificado validado e cadastrado com sucesso.");
          setFile(null);
          setSenha("");
        },
        onError: (err: unknown) => {
          const anyErr = err as { data?: { error?: string }; message?: string };
          setErro(anyErr?.data?.error || anyErr?.message || "Falha ao validar o certificado.");
        },
      },
    );
  };

  const handleRemove = () => {
    if (!confirm("Remover o certificado digital A1 desta empresa?")) return;
    deleteCertificado.mutate(
      { id: company.id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCompaniesQueryKey() });
          setSucesso(null);
          setErro(null);
        },
      },
    );
  };

  const isBusy = upload.isUploading || uploadCertificado.isPending;

  return (
    <div className="space-y-4">
      {configurado ? (
        <div className="flex items-start gap-3 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
          <div>
            <div className="font-medium">Certificado cadastrado: {company.certificadoA1Titular}</div>
            <div className="text-xs opacity-80">
              Válido até {company.certificadoA1Validade ? formatDate(company.certificadoA1Validade) : "-"} · Ambiente:{" "}
              {company.certificadoA1Ambiente === "producao" ? "Produção" : "Produção Restrita (homologação)"}
            </div>
          </div>
          <Button type="button" variant="ghost" size="sm" className="ml-auto text-destructive hover:text-destructive" onClick={handleRemove} disabled={deleteCertificado.isPending}>
            <Trash2 className="h-4 w-4 mr-1" /> Remover
          </Button>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-md border border-muted bg-muted/30 p-3 text-sm text-muted-foreground">
          <XCircle className="h-4 w-4 mt-0.5 shrink-0" />
          Nenhum certificado digital A1 cadastrado. A transmissão de eventos ao eSocial exigirá este certificado.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-2 md:col-span-1">
          <Label htmlFor="certFile">Arquivo do certificado (.pfx)</Label>
          <Input
            id="certFile"
            type="file"
            accept=".pfx,.p12"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
        </div>
        <div className="space-y-2 md:col-span-1">
          <Label htmlFor="certSenha">Senha do certificado</Label>
          <Input
            id="certSenha"
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            placeholder="Senha do arquivo .pfx"
          />
        </div>
        <div className="space-y-2 md:col-span-1">
          <Label htmlFor="certAmbiente">Ambiente eSocial</Label>
          <select
            id="certAmbiente"
            value={ambiente}
            onChange={(e) => setAmbiente(e.target.value as "restrita" | "producao")}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <option value="restrita">Produção Restrita (homologação)</option>
            <option value="producao">Produção</option>
          </select>
        </div>
      </div>

      {erro && (
        <div className="flex items-start gap-2 text-sm text-destructive">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          {erro}
        </div>
      )}
      {sucesso && (
        <div className="flex items-start gap-2 text-sm text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
          {sucesso}
        </div>
      )}

      <Button type="button" onClick={handleUpload} disabled={isBusy || !file || !senha}>
        <UploadCloud className="h-4 w-4 mr-2" />
        {isBusy ? "Validando certificado..." : "Enviar e validar certificado"}
      </Button>
    </div>
  );
}
