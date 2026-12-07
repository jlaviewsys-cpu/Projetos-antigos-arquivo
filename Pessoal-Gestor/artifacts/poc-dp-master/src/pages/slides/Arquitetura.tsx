export default function Arquitetura() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg">
      <div className="absolute top-0 left-0 h-full w-[0.6vw] bg-accent" />
      <div className="relative z-10 h-full px-[7vw] py-[9vh] flex flex-col">
        <p className="font-body text-primary/60 text-[1.5vw] font-semibold uppercase tracking-[0.2em]">
          Arquitetura
        </p>
        <h2 className="font-display font-bold text-primary text-[3.8vw] tracking-tight mt-[1.5vh] [text-wrap:balance]">
          Uma plataforma, muitos conselhos
        </h2>
        <div className="flex gap-[3vw] mt-[7vh] items-stretch">
          <div className="flex-1 bg-white shadow-sm px-[2vw] py-[3.5vh]">
            <p className="font-display font-bold text-text text-[1.9vw]">Aplicação web</p>
            <p className="font-body text-muted text-[1.6vw] mt-[1vh] leading-relaxed [text-wrap:pretty]">
              Interface responsiva em português, acessada pelo navegador, sem
              instalação local.
            </p>
          </div>
          <div className="flex-1 bg-white shadow-sm px-[2vw] py-[3.5vh]">
            <p className="font-display font-bold text-text text-[1.9vw]">API documentada</p>
            <p className="font-body text-muted text-[1.6vw] mt-[1vh] leading-relaxed [text-wrap:pretty]">
              Contratos OpenAPI que facilitam integrações futuras com outros
              sistemas do conselho.
            </p>
          </div>
          <div className="flex-1 bg-white shadow-sm px-[2vw] py-[3.5vh]">
            <p className="font-display font-bold text-text text-[1.9vw]">Banco PostgreSQL</p>
            <p className="font-body text-muted text-[1.6vw] mt-[1vh] leading-relaxed [text-wrap:pretty]">
              Dados relacionais com histórico, integridade referencial e cópias
              de segurança.
            </p>
          </div>
        </div>
        <div className="mt-[6vh] bg-primary/5 px-[2.5vw] py-[3vh] max-w-[80vw]">
          <p className="font-body text-text text-[1.7vw] leading-relaxed [text-wrap:pretty]">
            Cada conselho é cadastrado com CNPJ, UF e certificado digital A1
            próprios — Enfermagem, Contabilidade, Engenharia ou qualquer outra
            categoria, em qualquer estado.
          </p>
        </div>
      </div>
    </div>
  );
}
