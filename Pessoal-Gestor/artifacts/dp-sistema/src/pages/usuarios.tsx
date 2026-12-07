import { useState } from "react";
import { 
  useListUsers, 
  useCreateUser, 
  useUpdateUser,
  useToggleUserMfa,
  useListEmployees,
  getListUsersQueryKey,
  UserPerfil
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Skeleton } from "@/components/shared";
import { formatDate } from "@/lib/utils";
import { ShieldCheck, UserPlus, Lock, KeyRound, Smartphone, Copy, Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

export default function Usuarios() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { data: users, isLoading } = useListUsers();
  const { data: employees } = useListEmployees();
  
  const createMutation = useCreateUser();
  const updateMutation = useUpdateUser();
  const mfaMutation = useToggleUserMfa();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  
  // MFA Modal state
  const [mfaData, setMfaData] = useState<{open: boolean, secret?: string | null, url?: string | null, isEnabling?: boolean}>({ open: false });
  const [copied, setCopied] = useState(false);

  const [formData, setFormData] = useState({
    nome: "",
    email: "",
    senha: "",
    perfil: "servidor" as UserPerfil,
    employeeId: "none",
    ativo: true
  });

  const openCreate = () => {
    setEditingId(null);
    setFormData({ nome: "", email: "", senha: "", perfil: "servidor", employeeId: "none", ativo: true });
    setIsModalOpen(true);
  };

  const openEdit = (user: any) => {
    setEditingId(user.id);
    setFormData({ 
      nome: user.nome, 
      email: user.email, 
      senha: "", // empty so it only updates if changed
      perfil: user.perfil, 
      employeeId: user.employeeId ? String(user.employeeId) : "none", 
      ativo: user.ativo 
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const empId = formData.employeeId === "none" ? null : Number(formData.employeeId);
    
    if (editingId) {
      updateMutation.mutate({
        id: editingId,
        data: {
          nome: formData.nome,
          perfil: formData.perfil,
          ativo: formData.ativo,
          employeeId: empId,
          ...(formData.senha.length >= 6 ? { senha: formData.senha } : {})
        }
      }, {
        onSuccess: () => {
          toast({ title: "Usuário atualizado" });
          setIsModalOpen(false);
          queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });
        },
        onError: (err: any) => toast({ title: "Erro", description: err.data?.error, variant: "destructive" })
      });
    } else {
      if (formData.senha.length < 6) {
        toast({ title: "Senha muito curta", variant: "destructive" });
        return;
      }
      createMutation.mutate({
        data: {
          nome: formData.nome,
          email: formData.email,
          senha: formData.senha,
          perfil: formData.perfil,
          employeeId: empId
        }
      }, {
        onSuccess: () => {
          toast({ title: "Usuário criado com sucesso" });
          setIsModalOpen(false);
          queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });
        },
        onError: (err: any) => toast({ title: "Erro", description: err.data?.error, variant: "destructive" })
      });
    }
  };

  const toggleStatus = (id: number, currentStatus: boolean) => {
    updateMutation.mutate({ id, data: { ativo: !currentStatus } }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() })
    });
  };

  const handleToggleMfa = (id: number, currentEnabled: boolean) => {
    const action = !currentEnabled;
    mfaMutation.mutate({ id, data: { enabled: action } }, {
      onSuccess: (res) => {
        queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });
        if (action && res.secret) {
          // Exibir segredo para configuração no Auth app
          setMfaData({ open: true, secret: res.secret, url: res.otpauthUrl, isEnabling: true });
        } else {
          toast({ title: "MFA Desabilitado" });
        }
      }
    });
  };

  const copySecret = () => {
    if (mfaData.secret) {
      navigator.clipboard.writeText(mfaData.secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="p-8 space-y-6">
      <PageHeader 
        title="Gestão de Usuários" 
        description="Controle de acessos, perfis e autenticação de dois fatores (MFA)" 
        actions={
          <Button onClick={openCreate}>
            <UserPlus className="mr-2 h-4 w-4" /> Novo Usuário
          </Button>
        }
      />

      <Card>
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Nome / E-mail</TableHead>
              <TableHead>Perfil</TableHead>
              <TableHead>Vínculo DP</TableHead>
              <TableHead className="text-center">MFA (2FA)</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array(3).fill(0).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-10 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-6 w-12 mx-auto rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-6 w-16 mx-auto rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-24 ml-auto" /></TableCell>
                </TableRow>
              ))
            ) : !users?.length ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Nenhum usuário cadastrado</TableCell></TableRow>
            ) : (
              users.map((u) => (
                <TableRow key={u.id} className={!u.ativo ? "opacity-60 bg-muted/20" : ""}>
                  <TableCell>
                    <div className="font-bold text-sm">{u.nome}</div>
                    <div className="text-xs text-muted-foreground">{u.email}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="uppercase text-[10px] bg-card">
                      {u.perfil}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {u.employeeId ? `Matrícula #${u.employeeId}` : 'Sem vínculo'}
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex justify-center">
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className={`h-7 px-2 text-[10px] uppercase font-bold border ${u.mfaEnabled ? 'border-success text-success bg-success/10 hover:bg-success/20 hover:text-success' : 'border-muted-foreground/30 text-muted-foreground hover:bg-muted'}`}
                        onClick={() => handleToggleMfa(u.id, u.mfaEnabled)}
                        title={u.mfaEnabled ? "Desabilitar MFA" : "Habilitar MFA"}
                        disabled={mfaMutation.isPending}
                      >
                        <Smartphone className="h-3 w-3 mr-1" />
                        {u.mfaEnabled ? "Ativo" : "Off"}
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant={u.ativo ? "success" : "secondary"} className="uppercase text-[10px]">
                      {u.ativo ? "Ativo" : "Bloqueado"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" size="sm" onClick={() => toggleStatus(u.id, u.ativo)}>
                        {u.ativo ? <Lock className="h-3 w-3 mr-1" /> : <ShieldCheck className="h-3 w-3 mr-1" />}
                        {u.ativo ? "Bloquear" : "Ativar"}
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => openEdit(u)}>
                        <KeyRound className="h-3 w-3 mr-1" /> Editar
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Modal User Form */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editingId ? "Editar Usuário" : "Novo Usuário"}</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Nome Completo *</Label>
              <Input required value={formData.nome} onChange={e => setFormData({...formData, nome: e.target.value})} />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>E-mail (Login) *</Label>
                <Input type="email" required disabled={!!editingId} value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className={editingId ? "bg-muted" : ""} />
              </div>
              <div className="space-y-2">
                <Label>{editingId ? "Nova Senha (Opcional)" : "Senha *"}</Label>
                <Input type="password" required={!editingId} minLength={6} value={formData.senha} onChange={e => setFormData({...formData, senha: e.target.value})} placeholder={editingId ? "Deixe em branco para manter" : "Mínimo 6 caracteres"} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Perfil de Acesso *</Label>
                <Select value={formData.perfil} onValueChange={(v) => setFormData({...formData, perfil: v as UserPerfil})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Administrador (Total)</SelectItem>
                    <SelectItem value="gestor">Gestor RH</SelectItem>
                    <SelectItem value="servidor">Servidor (Apenas Portal)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Vincular a Funcionário (DP)</Label>
                <Select value={formData.employeeId} onValueChange={(v) => setFormData({...formData, employeeId: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">-- Não vincular --</SelectItem>
                    {employees?.map(e => <SelectItem key={e.id} value={e.id.toString()}>{e.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
                <p className="text-[10px] text-muted-foreground mt-1 leading-tight">Necessário para uso do Portal do Servidor e Requerimentos.</p>
              </div>
            </div>

            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>Salvar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal MFA Setup */}
      <Dialog open={mfaData.open} onOpenChange={(open) => setMfaData({ ...mfaData, open })}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-primary" /> Configuração de MFA Concluída
            </DialogTitle>
            <DialogDescription>
              A autenticação em duas etapas foi ativada. Instrua o usuário a configurar seu aplicativo autenticador (Google Authenticator, Authy, etc).
            </DialogDescription>
          </DialogHeader>
          <div className="bg-slate-50 dark:bg-slate-900 border p-6 rounded-lg text-center space-y-4 my-4">
            <p className="text-sm text-muted-foreground">Chave de configuração manual:</p>
            <div className="flex items-center justify-center gap-2">
              <code className="text-xl font-bold tracking-wider text-primary bg-primary/10 px-4 py-2 rounded-md">
                {mfaData.secret}
              </code>
              <Button variant="outline" size="icon" onClick={copySecret} title="Copiar">
                {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-4 max-w-xs mx-auto">
              Guarde esta chave. O usuário precisará inseri-la em seu aplicativo para gerar os códigos de acesso.
            </p>
          </div>
          <DialogFooter>
            <Button onClick={() => setMfaData({ open: false })}>Entendido, fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}