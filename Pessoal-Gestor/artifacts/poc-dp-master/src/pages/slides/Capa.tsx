const base = import.meta.env.BASE_URL;

export default function Capa() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-primary">
      <img
        src={`${base}hero.jpg`}
        crossOrigin="anonymous"
        alt="Sede institucional"
        className="absolute inset-0 w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#0b1f47]/95 via-[#0b1f47]/75 to-[#0b1f47]/30" />
      <div className="relative z-10 h-full flex flex-col justify-between px-[7vw] py-[8vh]">
        <div className="flex items-center gap-[1vw]">
          <div className="w-[2.6vw] h-[2.6vw] bg-accent rounded-[0.4vw]" />
          <span className="font-display font-bold text-white text-[1.6vw] tracking-tight">
            DP Master ViewSys
          </span>
        </div>
        <div className="max-w-[58vw]">
          <p className="font-body text-accent text-[1.5vw] font-semibold uppercase tracking-[0.25em]">
            Prova de Conceito
          </p>
          <h1 className="font-display font-black text-white text-[5.2vw] leading-[1.05] tracking-tighter mt-[2vh] [text-wrap:balance]">
            Gestão de pessoal para conselhos profissionais
          </h1>
          <p className="font-body text-white/80 text-[1.9vw] mt-[3vh] leading-relaxed [text-wrap:pretty]">
            Demonstração ao vivo do ciclo completo do departamento pessoal — da
            admissão à prestação de contas.
          </p>
        </div>
        <p className="font-body text-white/60 text-[1.5vw]">
          Qualquer conselho, qualquer categoria, qualquer UF · Agosto de 2026
        </p>
      </div>
    </div>
  );
}
