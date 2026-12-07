import { useState, useRef } from "react";
import { 
  useListDocuments, 
  useCreateDocument, 
  useDeleteDocument,
  useSignDocument,
  useListEmployees,
  useGetMe,
  getListDocumentsQueryKey,
  DocumentCategoria
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Skeleton } from "@/components/shared";
import { formatDate } from "@/lib/utils";
import { Files, Upload, Trash2, FileSignature, Download, FileText, CheckCircle2, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const catLabels: Record<string, string> = {
  contrato: "Contrato de Trabalho",
  atestado: "Atestado Médico",
  portaria: "Portaria / Nomeação",
  oficio: "Ofício",
  declaracao: "Declaração",
  outros: "Outros Documentos"
};

export default function Documentos() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: user } = useGetMe();
  
  const isServidor = user?.perfil === "servidor";
  const [filterEmployee, setFilterEmployee] = useState<string>("");
  
  const queryEmployeeId = (isServidor ? user?.employeeId : filterEmployee ? Number(filterEmployee) : undefined) ?? undefined;
  
  const { data: employees } = useListEmployees();
  const { data: documents, isLoading } = useListDocuments({ employeeId: queryEmployeeId });

  const createMutation = useCreateDocument();
  const deleteMutation = useDeleteDocument();
  const signMutation = useSignDocument();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [formData, setFormData] = useState({
    employeeId: "",
    titulo: "",
    categoria: "outros" as DocumentCategoria,
    fileBase64: "",
    fileName: "",
    contentType: ""
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // Check size limit (<8MB is safe for Base64 in this API)
    if (file.size > 8 * 1024 * 1024) {
      toast({ title: "Arquivo muito grande", description: "O limite é de 8MB", variant: "destructive" });
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      const base64 = dataUrl.split(",")[1];
      setFormData(prev => ({
        ...prev,
        fileBase64: base64,
        fileName: file.name,
        contentType: file.type || "application/octet-stream",
        titulo: prev.titulo || file.name.split('.')[0]
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.fileBase64) {
      toast({ title: "Erro", description: "Selecione um arquivo", variant: "destructive" });
      return;
    }
    
    const empId = isServidor ? user?.employeeId : formData.employeeId ? Number(formData.employeeId) : undefined;

    createMutation.mutate({
      data: {
        employeeId: empId,
        titulo: formData.titulo,
        categoria: formData.categoria,
        fileName: formData.fileName,
        contentType: formData.contentType,
        conteudoBase64: formData.fileBase64
      }
    }, {
      onSuccess: () => {
        toast({ title: "Documento salvo no GED" });
        setIsModalOpen(false);
        queryClient.invalidateQueries({ queryKey: getListDocumentsQueryKey() });
        setFormData({ employeeId: "", titulo: "", categoria: "outros", fileBase64: "", fileName: "", contentType: "" });
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    });
  };

  const handleDelete = (id: number) => {
    if (!confirm("Remover este documento permanentemente?")) return;
    deleteMutation.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Documento removido" });
        queryClient.invalidateQueries({ queryKey: getListDocumentsQueryKey() });
      }
    });
  };

  const handleSign = (id: number) => {
    if (!confirm("Assinar documento digitalmente com seu perfil? Esta ação não pode ser desfeita.")) return;
    signMutation.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Documento assinado com sucesso" });
        queryClient.invalidateQueries({ queryKey: getListDocumentsQueryKey() });
      }
    });
  };

  const downloadRaw = async (id: number, fileName: string) => {
    try {
      toast({ title: "Iniciando download..." });
      const resp = await fetch(`${import.meta.env.BASE_URL}api/documents/${id}`);
      if (!resp.ok) throw new Error("Falha ao baixar documento");
      const doc = await resp.json();
      
      if (!doc || !doc.conteudoBase64) throw new Error("Sem conteúdo");
      
      const byteCharacters = atob(doc.conteudoBase64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: doc.contentType });
      
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      toast({ title: "Erro no download", variant: "destructive" });
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  };

  return (
    <div className="p-8 space-y-6">
      <PageHeader 
        title="Repositório Eletrônico (GED)" 
        description="Gestão de documentos, portarias, contratos e atestados com assinatura digital" 
        actions={
          <Button onClick={() => setIsModalOpen(true)}>
            <Upload className="mr-2 h-4 w-4" />
            Novo Documento
          </Button>
        }
      />

      {!isServidor && (
        <div className="flex mb-6">
          <div className="w-full sm:w-80">
            <Label className="mb-2 block text-xs font-medium text-muted-foreground">Filtrar Pasta do Funcionário</Label>
            <Select value={filterEmployee} onValueChange={setFilterEmployee}>
              <SelectTrigger className="bg-background">
                <SelectValue placeholder="Repositório Geral Institucional" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Repositório Institucional (Geral)</SelectItem>
                {employees?.map(e => (
                  <SelectItem key={e.id} value={e.id.toString()}>{e.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      <Card>
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Arquivo</TableHead>
              <TableHead>Detalhes</TableHead>
              <TableHead>Categoria</TableHead>
              <TableHead>Assinatura Digital</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array(4).fill(0).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-8 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-6 w-24 rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-24 ml-auto" /></TableCell>
                </TableRow>
              ))
            ) : !documents?.length ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-16 text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <Files className="h-10 w-10 text-muted-foreground/30 mb-2" />
                    <span>O repositório está vazio.</span>
                    <span className="text-xs">Faça o upload do primeiro documento.</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              documents.map((doc) => (
                <TableRow key={doc.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded bg-primary/10 flex items-center justify-center shrink-0">
                        <FileText className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <div className="font-medium text-sm">{doc.titulo}</div>
                        <div className="text-xs text-muted-foreground font-mono truncate max-w-[200px]" title={doc.fileName}>
                          {doc.fileName}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    <div className="font-mono">{formatSize(doc.tamanho)}</div>
                    <div>{formatDate(doc.createdAt)}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="font-normal bg-card">
                      {catLabels[doc.categoria] || doc.categoria}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {doc.assinadoPor ? (
                      <div className="flex flex-col text-xs bg-success/10 text-success-foreground p-2 rounded border border-success/20 w-max">
                        <span className="font-semibold flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3" /> Assinado
                        </span>
                        <span className="truncate max-w-[180px]">{doc.assinadoPor}</span>
                        <span className="text-[10px] opacity-80">{formatDate(doc.assinadoEm)}</span>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Lock className="h-3 w-3 opacity-50" /> Sem assinatura
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button variant="outline" size="sm" onClick={() => downloadRaw(doc.id, doc.fileName)}>
                        <Download className="h-4 w-4" />
                      </Button>
                      {!doc.assinadoPor && (
                        <Button variant="secondary" size="sm" onClick={() => handleSign(doc.id)} className="bg-blue-100 text-blue-700 hover:bg-blue-200">
                          <FileSignature className="h-4 w-4" />
                        </Button>
                      )}
                      {!doc.assinadoPor && (
                        <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10" onClick={() => handleDelete(doc.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Anexar Documento</DialogTitle>
            <DialogDescription>
              Faça upload de um arquivo PDF, Imagem ou Documento (Max 8MB).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpload} className="space-y-4 py-4">
            {!isServidor && (
              <div className="space-y-2">
                <Label>Pasta do Funcionário (Opcional)</Label>
                <Select value={formData.employeeId} onValueChange={(v) => setFormData({...formData, employeeId: v})}>
                  <SelectTrigger>
                    <SelectValue placeholder="Repositório Institucional (Geral)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Repositório Institucional (Geral)</SelectItem>
                    {employees?.map(e => (
                      <SelectItem key={e.id} value={e.id.toString()}>{e.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            
            <div className="space-y-2">
              <Label>Categoria *</Label>
              <Select value={formData.categoria} onValueChange={(v) => setFormData({...formData, categoria: v as DocumentCategoria})}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(catLabels).map(([val, label]) => (
                    <SelectItem key={val} value={val}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Título do Documento *</Label>
              <Input 
                required
                placeholder="Ex: Contrato de Trabalho Assinado"
                value={formData.titulo}
                onChange={(e) => setFormData({...formData, titulo: e.target.value})}
              />
            </div>

            <div className="space-y-2">
              <Label>Arquivo *</Label>
              <Input 
                type="file" 
                required
                ref={fileInputRef}
                onChange={handleFileChange}
                accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                className="file:mr-4 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20 cursor-pointer"
              />
            </div>

            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={createMutation.isPending || !formData.fileBase64}>Upload Seguro</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}