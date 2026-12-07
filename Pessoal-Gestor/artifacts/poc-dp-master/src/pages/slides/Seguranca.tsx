export default function Seguranca() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg">
      <div className="absolute top-0 left-0 h-full w-[0.6vw] bg-accent" />
      <div className="absolute -left-[10vw] -bottom-[24vh] w-[34vw] h-[34vw] rounded-full bg-primary/5" />
      <div className="relative z-10 h-full px-[7vw] py-[9vh] flex">
        <div className="w-[38vw] pr-[4vw]">
          <p className="font-body text-primary/60 text-[1.5vw] font-semibold uppercase tracking-[0.2em]">
            Segurança e conformidade
          </p>
          <h2 className="font-display font-bold text-primary text-[3.6vw] tracking-tight mt-[1.5vh] [text-wrap:balance]">
            Acesso controlado, ações rastreadas
          </h2>
          <p className="font-body text-muted text-[1.7vw] mt-[3vh] leading-relaxed [text-wrap:pretty]">
            Cada perfil vê apenas o necessário — princípio da necessidade da
            LGPD aplicado no servidor, não na tela.
          </p>
        </div>
        <div className="flex-1 flex flex-col justify-center gap-[3.2vh]">
          <div className="flex items-baseline gap-[1.4vw]">
            <span className="font-display font-black text-accent text-[2.6vw] w-[4vw] shrink-0">01</span>
            <p className="font-body text-text text-[1.8vw]">
              Três perfis — Administrador, Gestor e Servidor — com regras aplicadas no servidor
            </p>
          </div>
          <div className="flex items-baseline gap-[1.4vw]">
            <span className="font-display font-black text-accent text-[2.6vw] w-[4vw] shrink-0">02</span>
            <p className="font-body text-text text-[1.8vw]">
              Autenticação em duas etapas por aplicativo autenticador (TOTP)
            </p>
          </div>
          <div className="flex items-baseline gap-[1.4vw]">
            <span className="font-display font-black text-accent text-[2.6vw] w-[4vw] shrink-0">03</span>
            <p className="font-body text-text text-[1.8vw]">
              Trilha de auditoria permanente: autor, IP, data e hora de cada ação
            </p>
          </div>
          <div className="flex items-baseline gap-[1.4vw]">
            <span className="font-display font-black text-accent text-[2.6vw] w-[4vw] shrink-0">04</span>
            <p className="font-body text-text text-[1.8vw]">
              Certificado A1 guardado com criptografia forte; documentos assinados são imutáveis
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
