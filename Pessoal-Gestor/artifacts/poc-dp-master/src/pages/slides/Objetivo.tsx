export default function Objetivo() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg">
      <div className="absolute top-0 left-0 h-full w-[0.6vw] bg-accent" />
      <div className="absolute -right-[8vw] -top-[20vh] w-[36vw] h-[36vw] rounded-full bg-primary/5" />
      <div className="relative z-10 h-full px-[7vw] py-[9vh] flex flex-col">
        <p className="font-body text-primary/60 text-[1.5vw] font-semibold uppercase tracking-[0.2em]">
          Objetivo da PoC
        </p>
        <h2 className="font-display font-bold text-primary text-[3.8vw] tracking-tight mt-[1.5vh] [text-wrap:balance]">
          O que a demonstração comprova
        </h2>
        <div className="grid grid-cols-2 gap-x-[4vw] gap-y-[4vh] mt-[7vh] max-w-[80vw]">
          <div>
            <p className="font-display font-bold text-text text-[1.9vw]">
              Sistema funcional, 100% web
            </p>
            <p className="font-body text-muted text-[1.6vw] mt-[1vh] leading-relaxed [text-wrap:pretty]">
              Nenhuma instalação local: toda a operação acontece no navegador,
              em português, com dados reais.
            </p>
          </div>
          <div>
            <p className="font-display font-bold text-text text-[1.9vw]">
              Ciclo completo do DP
            </p>
            <p className="font-body text-muted text-[1.6vw] mt-[1vh] leading-relaxed [text-wrap:pretty]">
              Cadastro, folha, ponto, benefícios, requerimentos, documentos,
              SST, capacitação e prestação de contas.
            </p>
          </div>
          <div>
            <p className="font-display font-bold text-text text-[1.9vw]">
              Segurança verificável ao vivo
            </p>
            <p className="font-body text-muted text-[1.6vw] mt-[1vh] leading-relaxed [text-wrap:pretty]">
              Perfis de acesso, autenticação em duas etapas e trilha de
              auditoria demonstrados na prática.
            </p>
          </div>
          <div>
            <p className="font-display font-bold text-text text-[1.9vw]">
              Pronto para qualquer conselho
            </p>
            <p className="font-body text-muted text-[1.6vw] mt-[1vh] leading-relaxed [text-wrap:pretty]">
              Cadastro multiorgão: serve a conselhos de qualquer categoria
              profissional e de qualquer UF.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
