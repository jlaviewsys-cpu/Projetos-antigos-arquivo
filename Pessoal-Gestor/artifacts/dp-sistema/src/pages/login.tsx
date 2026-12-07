import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLogin, useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Calculator, ShieldCheck, Loader2 } from "lucide-react";
import { useState } from "react";

const loginSchema = z.object({
  email: z.string().email("E-mail inválido"),
  senha: z.string().min(6, "A senha deve ter no mínimo 6 caracteres"),
  mfaCode: z.string().optional(),
});

export default function Login() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [mfaRequired, setMfaRequired] = useState(false);

  const { refetch } = useGetMe({
    query: {
      enabled: false,
      queryKey: getGetMeQueryKey(),
    }
  });

  const loginMutation = useLogin();

  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      senha: "",
      mfaCode: "",
    },
  });

  const onSubmit = (data: z.infer<typeof loginSchema>) => {
    loginMutation.mutate(
      { data },
      {
        onSuccess: async () => {
          // Refetch 'me' query to update global auth state
          await refetch();
          setLocation("/");
        },
        onError: (error: any) => {
          const apiError = error?.data?.error;
          if (error?.status === 401 && apiError === "MFA_REQUIRED") {
            setMfaRequired(true);
            return;
          }
          
          toast({
            title: "Erro na autenticação",
            description: apiError || "Verifique suas credenciais e tente novamente.",
            variant: "destructive",
          });
        },
      }
    );
  };

  const isPending = loginMutation.isPending;

  return (
    <div className="min-h-screen flex w-full">
      {/* Decorative Left Side */}
      <div className="hidden lg:flex w-[45%] bg-slate-900 flex-col justify-between p-12 text-white relative overflow-hidden">
        {/* Subtle geometric pattern */}
        <div className="absolute inset-0 opacity-10 pointer-events-none">
          <div className="absolute top-[-10%] right-[-10%] w-[80%] h-[80%] rounded-full bg-blue-500 blur-3xl mix-blend-screen" />
          <div className="absolute bottom-[-10%] left-[-10%] w-[80%] h-[80%] rounded-full bg-blue-700 blur-3xl mix-blend-screen" />
        </div>

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600 shadow-sm text-white">
            <Calculator className="h-6 w-6" />
          </div>
          <span className="font-bold text-2xl tracking-tight">DP Master ViewSys</span>
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <h1 className="text-4xl font-semibold leading-tight text-white tracking-tight">
            Gestão inteligente de pessoal para conselhos profissionais
          </h1>
          <p className="text-slate-300 text-lg leading-relaxed">
            Plataforma centralizada para administração de pessoal, folha de pagamento, benefícios e integrações de conselhos profissionais de qualquer categoria e UF.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-sm font-medium text-slate-400">
          <ShieldCheck className="h-5 w-5" />
          Acesso restrito e monitorado
        </div>
      </div>

      {/* Login Right Side */}
      <div className="flex-1 flex flex-col justify-center px-4 sm:px-6 lg:px-20 xl:px-24 bg-slate-50 relative">
        <div className="mx-auto w-full max-w-sm">
          
          {/* Mobile Header (hidden on lg) */}
          <div className="lg:hidden flex items-center justify-center gap-2 mb-8">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-blue-700 text-white">
              <Calculator className="h-5 w-5" />
            </div>
            <span className="font-bold text-xl tracking-tight text-slate-900">DP Master ViewSys</span>
          </div>

          <Card className="border-0 shadow-lg shadow-slate-200/50 rounded-xl overflow-hidden ring-1 ring-slate-200">
            <CardHeader className="space-y-2 pb-6 text-center">
              <CardTitle className="text-2xl font-bold tracking-tight text-slate-900">
                {mfaRequired ? "Verificação em duas etapas" : "Acesso ao sistema"}
              </CardTitle>
              <CardDescription className="text-slate-500">
                {mfaRequired 
                  ? "Insira o código gerado pelo seu aplicativo autenticador."
                  : "Insira suas credenciais corporativas para continuar."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                
                <div className={mfaRequired ? "hidden" : "space-y-4"}>
                  <div className="space-y-2">
                    <Label htmlFor="email">E-mail corporativo</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="nome@conselho.gov.br"
                      {...form.register("email")}
                      disabled={isPending || mfaRequired}
                      className="bg-white"
                      autoComplete="email"
                    />
                    {form.formState.errors.email && (
                      <p className="text-sm text-red-500 font-medium">{form.formState.errors.email.message}</p>
                    )}
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="senha">Senha</Label>
                    </div>
                    <Input
                      id="senha"
                      type="password"
                      {...form.register("senha")}
                      disabled={isPending || mfaRequired}
                      className="bg-white"
                      autoComplete="current-password"
                    />
                    {form.formState.errors.senha && (
                      <p className="text-sm text-red-500 font-medium">{form.formState.errors.senha.message}</p>
                    )}
                  </div>
                </div>

                {mfaRequired && (
                  <div className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
                    <Label htmlFor="mfaCode" className="block text-center mb-4">
                      Código de 6 dígitos
                    </Label>
                    <div className="flex justify-center mb-2">
                      <InputOTP
                        maxLength={6}
                        value={form.watch("mfaCode")}
                        onChange={(val) => form.setValue("mfaCode", val)}
                        disabled={isPending}
                        autoFocus
                      >
                        <InputOTPGroup>
                          <InputOTPSlot index={0} className="w-12 h-14 text-lg bg-white" />
                          <InputOTPSlot index={1} className="w-12 h-14 text-lg bg-white" />
                          <InputOTPSlot index={2} className="w-12 h-14 text-lg bg-white" />
                          <InputOTPSlot index={3} className="w-12 h-14 text-lg bg-white" />
                          <InputOTPSlot index={4} className="w-12 h-14 text-lg bg-white" />
                          <InputOTPSlot index={5} className="w-12 h-14 text-lg bg-white" />
                        </InputOTPGroup>
                      </InputOTP>
                    </div>
                    {form.formState.errors.mfaCode && (
                      <p className="text-sm text-red-500 font-medium text-center">{form.formState.errors.mfaCode.message}</p>
                    )}
                  </div>
                )}

                <Button 
                  type="submit" 
                  className="w-full h-11 text-base font-medium shadow-sm"
                  disabled={isPending}
                >
                  {isPending ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : mfaRequired ? (
                    "Verificar e Entrar"
                  ) : (
                    "Entrar"
                  )}
                </Button>

                {mfaRequired && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="w-full text-slate-500 hover:text-slate-900 mt-2"
                    onClick={() => {
                      setMfaRequired(false);
                      form.setValue("mfaCode", "");
                    }}
                    disabled={isPending}
                  >
                    Voltar e alterar credenciais
                  </Button>
                )}
              </form>
            </CardContent>
          </Card>
          
          <div className="mt-8 text-center text-sm text-slate-500">
            &copy; {new Date().getFullYear()} DP Master ViewSys. Todos os direitos reservados.
          </div>
        </div>
      </div>
    </div>
  );
}