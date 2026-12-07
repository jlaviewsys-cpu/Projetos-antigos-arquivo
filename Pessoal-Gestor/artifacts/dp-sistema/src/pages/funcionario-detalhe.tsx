import { useState, useEffect } from "react";
import { useParams, useLocation, Link } from "wouter";
import { 
  useGetEmployee, 
  useCreateEmployee, 
  useUpdateEmployee,
  useListCompanies,
  useListDepartments,
  useListPositions,
  getGetEmployeeQueryKey,
  getListEsocialEventsQueryKey,
  useTerminateEmployee,
  useListEsocialEvents
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader, Skeleton } from "@/components/shared";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, Save, AlertCircle, CheckCircle2, Search } from "lucide-react";
import { 
  type ContratoTipo, 
  type EmployeeStatus,
  type EmployeeSexo,
  type EmployeeEstadoCivil,
  type EmployeeEscolaridade,
  type EmployeeRacaCor,
  type EmployeeCnhCategoria
} from "@workspace/api-client-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

const UFs = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"
];

export default function FuncionarioDetalhe() {
  const params = useParams();
  const isNew = !params.id || params.id === "novo";
  const id = isNew ? 0 : Number(params.id);
  
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const { data: companies } = useListCompanies();
  const { data: departments } = useListDepartments();
  const { data: positions } = useListPositions();
  
  const { data: employee, isLoading } = useGetEmployee(id, { 
    query: { enabled: !isNew, queryKey: getGetEmployeeQueryKey(id) }
  });

  const { data: esocialEvents } = useListEsocialEvents(
    { companyId: employee?.companyId },
    { query: { enabled: !!employee?.companyId, queryKey: getListEsocialEventsQueryKey({ companyId: employee?.companyId }) } }
  );
  
  const employeeEsocialEvents = esocialEvents?.filter(e => e.employeeId === id) || [];
  const hasS2200 = employeeEsocialEvents.some(e => e.tipo === 's2200_admissao' && e.status === 'enviado');
  const hasS2220 = employeeEsocialEvents.some(e => e.tipo === 's2220_exame_medico' && e.status === 'enviado');

  const createMutation = useCreateEmployee();
  const updateMutation = useUpdateEmployee();
  const terminateMutation = useTerminateEmployee();

  const [formData, setFormData] = useState({
    // Dados Pessoais
    nome: "", dataNascimento: "", sexo: "", estadoCivil: "",
    naturalidade: "", nacionalidade: "Brasileira", escolaridade: "", racaCor: "",

    // Filiação
    nomeMae: "", nomePai: "",

    // Documentação
    cpf: "", rg: "", rgOrgaoExpedidor: "", rgDataExpedicao: "",
    pis: "",
    ctps: "", ctpsSerie: "", ctpsUf: "",
    cnh: "", cnhCategoria: "", cnhValidade: "",
    tituloEleitor: "", zonaTitulo: "", secaoTitulo: "",
    certificadoMilitar: "", passaporte: "",

    // Endereço
    cep: "", logradouro: "", numero: "", complemento: "", bairro: "", cidade: "", estado: "",

    // Vínculo e outros
    companyId: "", departmentId: "", positionId: "",
    dataAdmissao: "", salario: "", tipoContrato: "clt", status: "ativo",
    telefone: "", email: ""
  });

  const [terminationData, setTerminationData] = useState({
    dataDemissao: "",
    motivo: "dispensa_sem_justa_causa",
    avisoPrevio: "indenizado"
  });
  const [isTerminationDialogOpen, setIsTerminationDialogOpen] = useState(false);

  useEffect(() => {
    if (employee && !isNew) {
      // Datas vêm da API como string ISO (ex: "2026-07-01T00:00:00.000Z");
      // os inputs <input type="date"> exigem exatamente "yyyy-MM-dd".
      const toDateInput = (value?: string | null) => (value ? value.slice(0, 10) : "");
      setFormData({
        nome: employee.nome || "",
        dataNascimento: toDateInput(employee.dataNascimento),
        sexo: employee.sexo || "",
        estadoCivil: employee.estadoCivil || "",
        naturalidade: employee.naturalidade || "",
        nacionalidade: employee.nacionalidade || "Brasileira",
        escolaridade: employee.escolaridade || "",
        racaCor: employee.racaCor || "",

        nomeMae: employee.nomeMae || "",
        nomePai: employee.nomePai || "",

        cpf: employee.cpf || "",
        rg: employee.rg || "",
        rgOrgaoExpedidor: employee.rgOrgaoExpedidor || "",
        rgDataExpedicao: toDateInput(employee.rgDataExpedicao),
        pis: employee.pis || "",
        ctps: employee.ctps || "",
        ctpsSerie: employee.ctpsSerie || "",
        ctpsUf: employee.ctpsUf || "",
        cnh: employee.cnh || "",
        cnhCategoria: employee.cnhCategoria || "",
        cnhValidade: toDateInput(employee.cnhValidade),
        tituloEleitor: employee.tituloEleitor || "",
        zonaTitulo: employee.zonaTitulo || "",
        secaoTitulo: employee.secaoTitulo || "",
        certificadoMilitar: employee.certificadoMilitar || "",
        passaporte: employee.passaporte || "",

        cep: employee.cep || "",
        logradouro: employee.logradouro || "",
        numero: employee.numero || "",
        complemento: employee.complemento || "",
        bairro: employee.bairro || "",
        cidade: employee.cidade || "",
        estado: employee.estado || "",

        companyId: employee.companyId.toString(),
        departmentId: employee.departmentId?.toString() || "",
        positionId: employee.positionId?.toString() || "",
        dataAdmissao: toDateInput(employee.dataAdmissao),
        salario: (employee.salario * 100).toString(),
        tipoContrato: employee.tipoContrato,
        status: employee.status,
        telefone: employee.telefone || "",
        email: employee.email || ""
      });
    }
  }, [employee, isNew]);

  const handleCepChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.replace(/\D/g, "");
    if (value.length > 8) value = value.slice(0, 8);
    if (value.length > 5) {
      value = value.replace(/^(\d{5})(\d)/, "$1-$2");
    }
    setFormData({ ...formData, cep: value });
  };

  const handleCepBlur = async () => {
    const cepDigits = formData.cep.replace(/\D/g, "");
    if (cepDigits.length === 8) {
      try {
        const response = await fetch(`https://viacep.com.br/ws/${cepDigits}/json/`);
        const data = await response.json();
        if (!data.erro) {
          setFormData(prev => ({
            ...prev,
            logradouro: data.logradouro || prev.logradouro,
            bairro: data.bairro || prev.bairro,
            cidade: data.localidade || prev.cidade,
            estado: data.uf || prev.estado,
          }));
        }
      } catch (err) {
        // silently ignore
      }
    }
  };

  const handleCurrencyInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.replace(/\D/g, "");
    if (value === "") value = "0";
    setFormData({ ...formData, salario: value });
  };

  const getFormattedSalario = () => {
    if (!formData.salario) return "";
    const floatValue = parseFloat(formData.salario) / 100;
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(floatValue);
  };

  const handleSubmit = (e: React.FormEvent | React.MouseEvent) => {
    e.preventDefault();
    
    const formatValue = (val: string) => val.trim() === "" ? undefined : val;

    const payload = {
      nome: formData.nome,
      dataNascimento: formatValue(formData.dataNascimento),
      sexo: formatValue(formData.sexo) as EmployeeSexo | undefined,
      estadoCivil: formatValue(formData.estadoCivil) as EmployeeEstadoCivil | undefined,
      naturalidade: formatValue(formData.naturalidade),
      nacionalidade: formatValue(formData.nacionalidade),
      escolaridade: formatValue(formData.escolaridade) as EmployeeEscolaridade | undefined,
      racaCor: formatValue(formData.racaCor) as EmployeeRacaCor | undefined,

      nomeMae: formatValue(formData.nomeMae),
      nomePai: formatValue(formData.nomePai),

      cpf: formData.cpf.replace(/\D/g, ""),
      rg: formatValue(formData.rg),
      rgOrgaoExpedidor: formatValue(formData.rgOrgaoExpedidor),
      rgDataExpedicao: formatValue(formData.rgDataExpedicao),
      pis: formatValue(formData.pis),
      ctps: formatValue(formData.ctps),
      ctpsSerie: formatValue(formData.ctpsSerie),
      ctpsUf: formatValue(formData.ctpsUf),
      cnh: formatValue(formData.cnh),
      cnhCategoria: formatValue(formData.cnhCategoria) as EmployeeCnhCategoria | undefined,
      cnhValidade: formatValue(formData.cnhValidade),
      tituloEleitor: formatValue(formData.tituloEleitor),
      zonaTitulo: formatValue(formData.zonaTitulo),
      secaoTitulo: formatValue(formData.secaoTitulo),
      certificadoMilitar: formatValue(formData.certificadoMilitar),
      passaporte: formatValue(formData.passaporte),

      cep: formatValue(formData.cep),
      logradouro: formatValue(formData.logradouro),
      numero: formatValue(formData.numero),
      complemento: formatValue(formData.complemento),
      bairro: formatValue(formData.bairro),
      cidade: formatValue(formData.cidade),
      estado: formatValue(formData.estado),

      companyId: Number(formData.companyId),
      departmentId: formData.departmentId ? Number(formData.departmentId) : undefined,
      positionId: formData.positionId ? Number(formData.positionId) : undefined,
      dataAdmissao: formData.dataAdmissao,
      salario: parseFloat(formData.salario.replace(/\D/g, "")) / 100 || 0,
      tipoContrato: formData.tipoContrato as ContratoTipo,
      status: formData.status as EmployeeStatus,
      
      telefone: formatValue(formData.telefone),
      email: formatValue(formData.email)
    };

    if (isNew) {
      createMutation.mutate({ data: payload }, {
        onSuccess: () => setLocation("/funcionarios")
      });
    } else {
      updateMutation.mutate({ id, data: payload }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetEmployeeQueryKey(id) });
          setLocation("/funcionarios");
        }
      });
    }
  };

  const handleTerminate = (e: React.FormEvent) => {
    e.preventDefault();
    terminateMutation.mutate({
      id,
      data: {
        dataDemissao: terminationData.dataDemissao,
        motivo: terminationData.motivo as any,
        avisoPrevio: terminationData.avisoPrevio as any
      }
    }, {
      onSuccess: () => {
        setIsTerminationDialogOpen(false);
        queryClient.invalidateQueries({ queryKey: getGetEmployeeQueryKey(id) });
        setLocation(`/funcionarios/${id}/rescisao`);
      }
    });
  };

  if (!isNew && isLoading) {
    return <div className="p-8"><Skeleton className="h-64 w-full" /></div>;
  }

  return (
    <div className="p-8 space-y-6 max-w-6xl mx-auto">
      <Breadcrumb className="mb-4">
        <BreadcrumbList>
          <BreadcrumbItem><BreadcrumbLink href="/funcionarios">Funcionários</BreadcrumbLink></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbPage>{isNew ? 'Admissão' : 'Editar Registro'}</BreadcrumbPage></BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <PageHeader 
        title={isNew ? "Admitir Funcionário" : "Ficha do Funcionário"} 
        description="Cadastro completo de informações do colaborador"
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setLocation("/funcionarios")}>
              <ChevronLeft className="mr-2 h-4 w-4" /> Voltar
            </Button>
            {!isNew && employee?.status !== 'inativo' && (
              <Dialog open={isTerminationDialogOpen} onOpenChange={setIsTerminationDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="destructive">
                    Demitir Funcionário
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Desligamento de Funcionário</DialogTitle>
                    <DialogDescription>
                      Preencha os dados da rescisão. Esta ação irá inativar o funcionário e calcular as verbas rescisórias.
                    </DialogDescription>
                  </DialogHeader>
                  <form id="form-demissao" onSubmit={handleTerminate} className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label>Data de Demissão *</Label>
                      <Input 
                        type="date" 
                        required 
                        value={terminationData.dataDemissao}
                        onChange={e => setTerminationData({...terminationData, dataDemissao: e.target.value})}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Motivo *</Label>
                      <select 
                        required
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        value={terminationData.motivo}
                        onChange={e => setTerminationData({...terminationData, motivo: e.target.value})}
                      >
                        <option value="dispensa_sem_justa_causa">Dispensa sem justa causa</option>
                        <option value="dispensa_com_justa_causa">Dispensa com justa causa</option>
                        <option value="pedido_demissao">Pedido de demissão</option>
                        <option value="termino_contrato_experiencia">Término de contrato de experiência</option>
                        <option value="acordo_mutuo">Acordo mútuo</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label>Aviso Prévio *</Label>
                      <select 
                        required
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        value={terminationData.avisoPrevio}
                        onChange={e => setTerminationData({...terminationData, avisoPrevio: e.target.value})}
                      >
                        <option value="indenizado">Aviso prévio indenizado</option>
                        <option value="trabalhado">Aviso prévio trabalhado</option>
                        <option value="dispensado">Dispensado do aviso</option>
                      </select>
                    </div>
                  </form>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsTerminationDialogOpen(false)}>Cancelar</Button>
                    <Button type="submit" form="form-demissao" disabled={terminateMutation.isPending}>
                      Confirmar Desligamento
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
            {!isNew && employee?.status === 'inativo' && (
              <Button variant="outline" asChild>
                <Link href={`/funcionarios/${id}/rescisao`}>
                  Ver Rescisão
                </Link>
              </Button>
            )}
            <Button onClick={handleSubmit} disabled={createMutation.isPending || updateMutation.isPending}>
              <Save className="mr-2 h-4 w-4" /> 
              {isNew ? "Salvar Admissão" : "Atualizar Cadastro"}
            </Button>
          </div>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-8 pb-12">
        {!isNew && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className={employee?.status === 'inativo' ? 'border-destructive/50 bg-destructive/5' : ''}>
              <CardHeader className={`border-b pb-4 ${employee?.status === 'inativo' ? 'bg-destructive/10' : 'bg-muted/20'}`}>
                <CardTitle className="text-base flex items-center gap-2">
                  Status do Vínculo
                  <Badge variant={employee?.status === 'inativo' ? 'destructive' : employee?.status === 'ativo' ? 'success' : 'secondary'} className="uppercase">
                    {employee?.status}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                {employee?.status === 'inativo' ? (
                  <div className="space-y-2 text-sm">
                    <p className="flex justify-between border-b pb-2">
                      <span className="text-muted-foreground">Data de Desligamento:</span>
                      <span className="font-mono">{employee.dataDemissao ? new Intl.DateTimeFormat('pt-BR').format(new Date(employee.dataDemissao)) : '-'}</span>
                    </p>
                    <p className="text-muted-foreground pt-2 text-xs">
                      Este funcionário encontra-se inativo e não será incluído nas próximas competências da folha de pagamento.
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Funcionário ativo e elegível para processamento na folha de pagamento.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="border-b bg-muted/20 pb-4">
                <CardTitle className="text-base flex items-center gap-2">
                  Obrigações eSocial
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      {hasS2200 ? <CheckCircle2 className="h-4 w-4 text-success" /> : <AlertCircle className="h-4 w-4 text-muted-foreground" />}
                      <span className={hasS2200 ? '' : 'text-muted-foreground'}>S-2200 (Admissão)</span>
                    </div>
                    {hasS2200 ? (
                      <Badge variant="outline" className="text-success border-success/30 bg-success/10 text-[10px]">Enviado</Badge>
                    ) : (
                      <Badge variant="secondary" className="text-[10px]">Pendente</Badge>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      {hasS2220 ? <CheckCircle2 className="h-4 w-4 text-success" /> : <AlertCircle className="h-4 w-4 text-muted-foreground" />}
                      <span className={hasS2220 ? '' : 'text-muted-foreground'}>S-2220 (Exame Médico)</span>
                    </div>
                    {hasS2220 ? (
                      <Badge variant="outline" className="text-success border-success/30 bg-success/10 text-[10px]">Enviado</Badge>
                    ) : (
                      <Badge variant="secondary" className="text-[10px]">Pendente</Badge>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Vínculo Empregatício */}
        <Card>
          <CardHeader className="border-b bg-muted/20 pb-4">
            <CardTitle className="text-base">Vínculo Empregatício</CardTitle>
          </CardHeader>
          <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="space-y-2 lg:col-span-2">
              <Label>Empresa *</Label>
              <select 
                required
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={formData.companyId}
                onChange={e => setFormData({...formData, companyId: e.target.value})}
              >
                <option value="">Selecione...</option>
                {companies?.map(c => <option key={c.id} value={c.id}>{c.razaoSocial}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label>Data de Admissão *</Label>
              <Input 
                type="date" 
                required
                value={formData.dataAdmissao}
                onChange={e => setFormData({...formData, dataAdmissao: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <Label>Status *</Label>
              <select 
                required
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={formData.status}
                onChange={e => setFormData({...formData, status: e.target.value})}
              >
                <option value="ativo">Ativo</option>
                <option value="inativo">Inativo</option>
                <option value="afastado">Afastado</option>
                <option value="ferias">Férias</option>
              </select>
            </div>

            <div className="space-y-2 lg:col-span-2">
              <Label>Departamento</Label>
              <select 
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={formData.departmentId}
                onChange={e => setFormData({...formData, departmentId: e.target.value})}
              >
                <option value="">Nenhum</option>
                {departments?.filter(d => !formData.companyId || d.companyId.toString() === formData.companyId)
                  .map(d => <option key={d.id} value={d.id}>{d.nome}</option>)}
              </select>
            </div>
            <div className="space-y-2 lg:col-span-2">
              <Label>Cargo / Função</Label>
              <select 
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={formData.positionId}
                onChange={e => setFormData({...formData, positionId: e.target.value})}
              >
                <option value="">Nenhum</option>
                {positions?.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </select>
            </div>
            
            <div className="space-y-2 lg:col-span-2">
              <Label>Salário Bruto *</Label>
              <Input 
                required
                className="font-mono text-lg"
                value={getFormattedSalario()}
                onChange={handleCurrencyInput}
              />
            </div>
            <div className="space-y-2 lg:col-span-2">
              <Label>Tipo de Contrato *</Label>
              <select 
                required
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring uppercase font-mono"
                value={formData.tipoContrato}
                onChange={e => setFormData({...formData, tipoContrato: e.target.value})}
              >
                <option value="clt">CLT</option>
                <option value="pj">PJ</option>
                <option value="estagiario">Estagiário</option>
                <option value="temporario">Temporário</option>
              </select>
            </div>
          </CardContent>
        </Card>

        {/* Dados Pessoais */}
        <Card>
          <CardHeader className="border-b bg-muted/20 pb-4">
            <CardTitle className="text-base">Dados Pessoais</CardTitle>
          </CardHeader>
          <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="space-y-2 lg:col-span-3">
              <Label>Nome Completo *</Label>
              <Input 
                required
                value={formData.nome}
                onChange={e => setFormData({...formData, nome: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <Label>Data de Nascimento</Label>
              <Input 
                type="date"
                value={formData.dataNascimento}
                onChange={e => setFormData({...formData, dataNascimento: e.target.value})}
              />
            </div>

            <div className="space-y-2">
              <Label>Sexo</Label>
              <select 
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={formData.sexo}
                onChange={e => setFormData({...formData, sexo: e.target.value})}
              >
                <option value="">Selecione...</option>
                <option value="M">Masculino</option>
                <option value="F">Feminino</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label>Estado Civil</Label>
              <select 
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={formData.estadoCivil}
                onChange={e => setFormData({...formData, estadoCivil: e.target.value})}
              >
                <option value="">Selecione...</option>
                <option value="solteiro">Solteiro(a)</option>
                <option value="casado">Casado(a)</option>
                <option value="divorciado">Divorciado(a)</option>
                <option value="viuvo">Viúvo(a)</option>
                <option value="uniao_estavel">União Estável</option>
                <option value="separado">Separado(a)</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label>Raça/Cor</Label>
              <select 
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={formData.racaCor}
                onChange={e => setFormData({...formData, racaCor: e.target.value})}
              >
                <option value="">Selecione...</option>
                <option value="branca">Branca</option>
                <option value="preta">Preta</option>
                <option value="parda">Parda</option>
                <option value="amarela">Amarela</option>
                <option value="indigena">Indígena</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label>Escolaridade</Label>
              <select 
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={formData.escolaridade}
                onChange={e => setFormData({...formData, escolaridade: e.target.value})}
              >
                <option value="">Selecione...</option>
                <option value="fundamental_incompleto">Fundamental Incompleto</option>
                <option value="fundamental_completo">Fundamental Completo</option>
                <option value="medio_incompleto">Médio Incompleto</option>
                <option value="medio_completo">Médio Completo</option>
                <option value="tecnico">Técnico</option>
                <option value="superior_incompleto">Superior Incompleto</option>
                <option value="superior_completo">Superior Completo</option>
                <option value="pos_graduacao">Pós-graduação</option>
                <option value="mestrado">Mestrado</option>
                <option value="doutorado">Doutorado</option>
              </select>
            </div>

            <div className="space-y-2 lg:col-span-2">
              <Label>Naturalidade</Label>
              <Input 
                placeholder="Cidade/UF de nascimento"
                value={formData.naturalidade}
                onChange={e => setFormData({...formData, naturalidade: e.target.value})}
              />
            </div>
            <div className="space-y-2 lg:col-span-2">
              <Label>Nacionalidade</Label>
              <Input 
                value={formData.nacionalidade}
                onChange={e => setFormData({...formData, nacionalidade: e.target.value})}
              />
            </div>

            <div className="space-y-2 lg:col-span-2">
              <Label>E-mail</Label>
              <Input 
                type="email"
                value={formData.email}
                onChange={e => setFormData({...formData, email: e.target.value})}
              />
            </div>
            <div className="space-y-2 lg:col-span-2">
              <Label>Telefone / Celular</Label>
              <Input 
                className="font-mono"
                value={formData.telefone}
                onChange={e => setFormData({...formData, telefone: e.target.value})}
              />
            </div>
          </CardContent>
        </Card>

        {/* Filiação */}
        <Card>
          <CardHeader className="border-b bg-muted/20 pb-4">
            <CardTitle className="text-base">Filiação</CardTitle>
          </CardHeader>
          <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label>Nome da Mãe</Label>
              <Input 
                value={formData.nomeMae}
                onChange={e => setFormData({...formData, nomeMae: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <Label>Nome do Pai</Label>
              <Input 
                value={formData.nomePai}
                onChange={e => setFormData({...formData, nomePai: e.target.value})}
              />
            </div>
          </CardContent>
        </Card>

        {/* Documentação */}
        <Card>
          <CardHeader className="border-b bg-muted/20 pb-4">
            <CardTitle className="text-base">Documentação</CardTitle>
          </CardHeader>
          <CardContent className="pt-6 space-y-8">
            
            {/* CPF / PIS */}
            <div>
              <h3 className="text-sm font-semibold mb-4 text-primary">Identificação Principal</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="space-y-2 lg:col-span-2">
                  <Label>CPF *</Label>
                  <Input 
                    required
                    className="font-mono"
                    maxLength={14}
                    value={formData.cpf}
                    onChange={e => setFormData({...formData, cpf: e.target.value})}
                  />
                </div>
                <div className="space-y-2 lg:col-span-2">
                  <Label>PIS/PASEP/NIS</Label>
                  <Input 
                    className="font-mono"
                    value={formData.pis}
                    onChange={e => setFormData({...formData, pis: e.target.value})}
                  />
                </div>
              </div>
            </div>

            {/* RG */}
            <div>
              <h3 className="text-sm font-semibold mb-4 text-primary">Identidade (RG)</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <Label>Número do RG</Label>
                  <Input 
                    className="font-mono"
                    value={formData.rg}
                    onChange={e => setFormData({...formData, rg: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Órgão Expedidor</Label>
                  <Input 
                    placeholder="Ex: SSP-SP"
                    value={formData.rgOrgaoExpedidor}
                    onChange={e => setFormData({...formData, rgOrgaoExpedidor: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Data de Expedição</Label>
                  <Input 
                    type="date"
                    value={formData.rgDataExpedicao}
                    onChange={e => setFormData({...formData, rgDataExpedicao: e.target.value})}
                  />
                </div>
              </div>
            </div>

            {/* CTPS */}
            <div>
              <h3 className="text-sm font-semibold mb-4 text-primary">Carteira de Trabalho (CTPS)</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <Label>Número</Label>
                  <Input 
                    className="font-mono"
                    value={formData.ctps}
                    onChange={e => setFormData({...formData, ctps: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Série</Label>
                  <Input 
                    className="font-mono"
                    value={formData.ctpsSerie}
                    onChange={e => setFormData({...formData, ctpsSerie: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <Label>UF</Label>
                  <select 
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    value={formData.ctpsUf}
                    onChange={e => setFormData({...formData, ctpsUf: e.target.value})}
                  >
                    <option value="">Selecione...</option>
                    {UFs.map(uf => <option key={uf} value={uf}>{uf}</option>)}
                  </select>
                </div>
              </div>
            </div>

            {/* CNH */}
            <div>
              <h3 className="text-sm font-semibold mb-4 text-primary">Carteira de Habilitação (CNH)</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <Label>Número da CNH</Label>
                  <Input 
                    className="font-mono"
                    value={formData.cnh}
                    onChange={e => setFormData({...formData, cnh: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Categoria</Label>
                  <select 
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    value={formData.cnhCategoria}
                    onChange={e => setFormData({...formData, cnhCategoria: e.target.value})}
                  >
                    <option value="">Selecione...</option>
                    <option value="A">A</option>
                    <option value="B">B</option>
                    <option value="AB">AB</option>
                    <option value="C">C</option>
                    <option value="D">D</option>
                    <option value="E">E</option>
                    <option value="ACC">ACC</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Validade</Label>
                  <Input 
                    type="date"
                    value={formData.cnhValidade}
                    onChange={e => setFormData({...formData, cnhValidade: e.target.value})}
                  />
                </div>
              </div>
            </div>

            {/* Título de Eleitor */}
            <div>
              <h3 className="text-sm font-semibold mb-4 text-primary">Título de Eleitor</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <Label>Número do Título</Label>
                  <Input 
                    className="font-mono"
                    value={formData.tituloEleitor}
                    onChange={e => setFormData({...formData, tituloEleitor: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Zona</Label>
                  <Input 
                    className="font-mono"
                    value={formData.zonaTitulo}
                    onChange={e => setFormData({...formData, zonaTitulo: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Seção</Label>
                  <Input 
                    className="font-mono"
                    value={formData.secaoTitulo}
                    onChange={e => setFormData({...formData, secaoTitulo: e.target.value})}
                  />
                </div>
              </div>
            </div>

            {/* Outros */}
            <div>
              <h3 className="text-sm font-semibold mb-4 text-primary">Outros Documentos</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label>Certificado Militar/Reservista</Label>
                  <Input 
                    className="font-mono"
                    value={formData.certificadoMilitar}
                    onChange={e => setFormData({...formData, certificadoMilitar: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Passaporte</Label>
                  <Input 
                    className="font-mono"
                    value={formData.passaporte}
                    onChange={e => setFormData({...formData, passaporte: e.target.value})}
                  />
                </div>
              </div>
            </div>

          </CardContent>
        </Card>

        {/* Endereço */}
        <Card>
          <CardHeader className="border-b bg-muted/20 pb-4">
            <CardTitle className="text-base">Endereço Residencial</CardTitle>
          </CardHeader>
          <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="space-y-2 md:col-span-3 lg:col-span-2">
              <Label>CEP</Label>
              <div className="relative">
                <Input 
                  className="font-mono pr-8"
                  placeholder="00000-000"
                  maxLength={9}
                  value={formData.cep}
                  onChange={handleCepChange}
                  onBlur={handleCepBlur}
                />
                <Search className="absolute right-2 top-2.5 h-4 w-4 text-muted-foreground" />
              </div>
            </div>

            <div className="space-y-2 md:col-span-7 lg:col-span-8">
              <Label>Logradouro (Rua, Av., etc.)</Label>
              <Input 
                value={formData.logradouro}
                onChange={e => setFormData({...formData, logradouro: e.target.value})}
              />
            </div>

            <div className="space-y-2 md:col-span-2 lg:col-span-2">
              <Label>Número</Label>
              <Input 
                value={formData.numero}
                onChange={e => setFormData({...formData, numero: e.target.value})}
              />
            </div>

            <div className="space-y-2 md:col-span-4">
              <Label>Complemento</Label>
              <Input 
                value={formData.complemento}
                onChange={e => setFormData({...formData, complemento: e.target.value})}
              />
            </div>

            <div className="space-y-2 md:col-span-4">
              <Label>Bairro</Label>
              <Input 
                value={formData.bairro}
                onChange={e => setFormData({...formData, bairro: e.target.value})}
              />
            </div>

            <div className="space-y-2 md:col-span-3">
              <Label>Cidade</Label>
              <Input 
                value={formData.cidade}
                onChange={e => setFormData({...formData, cidade: e.target.value})}
              />
            </div>

            <div className="space-y-2 md:col-span-1">
              <Label>UF</Label>
              <select 
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={formData.estado}
                onChange={e => setFormData({...formData, estado: e.target.value})}
              >
                <option value="">...</option>
                {UFs.map(uf => <option key={uf} value={uf}>{uf}</option>)}
              </select>
            </div>
          </CardContent>
        </Card>

      </form>
    </div>
  );
}
