export default function Conclusao() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-primary">
      <div className="absolute -left-[10vw] -top-[26vh] w-[40vw] h-[40vw] rounded-full bg-white/5" />
      <div className="absolute bottom-0 left-0 w-full h-[1.2vh] bg-accent" />
      <div className="relative z-10 h-full flex flex-col justify-center px-[7vw]">
        <div className="flex items-center gap-[1vw]">
          <div className="w-[2.2vw] h-[2.2vw] bg-accent rounded-[0.3vw]" />
          <span className="font-display font-bold text-white text-[1.6vw] tracking-tight">
            DP Master ViewSys
          </span>
        </div>
        <h2 className="font-display font-black text-white text-[4.6vw] leading-[1.1] tracking-tighter mt-[4vh] max-w-[64vw] [text-wrap:balance]">
          Pronto para operar no seu conselho
        </h2>
        <p className="font-body text-white/80 text-[1.9vw] mt-[3.5vh] max-w-[58vw] leading-relaxed [text-wrap:pretty]">
          Basta cadastrar o órgão, criar os usuários e, para as integrações
          governamentais, carregar o certificado digital A1 da entidade.
        </p>
        <p className="font-body text-white/50 text-[1.5vw] mt-[6vh]">
          Prova de Conceito · Agosto de 2026
        </p>
      </div>
    </div>
  );
}
