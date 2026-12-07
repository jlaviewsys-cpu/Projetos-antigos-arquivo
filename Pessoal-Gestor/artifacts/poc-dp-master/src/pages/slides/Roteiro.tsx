export default function Roteiro() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-primary">
      <div className="absolute -right-[12vw] -bottom-[30vh] w-[44vw] h-[44vw] rounded-full bg-white/5" />
      <div className="relative z-10 h-full px-[7vw] py-[9vh] flex flex-col">
        <p className="font-body text-accent text-[1.5vw] font-semibold uppercase tracking-[0.2em]">
          Roteiro da demonstração
        </p>
        <h2 className="font-display font-bold text-white text-[3.8vw] tracking-tight mt-[1.5vh]">
          Oito etapas, 90 minutos
        </h2>
        <div className="grid grid-cols-4 gap-x-[2.5vw] gap-y-[4.5vh] mt-[7vh]">
          <div>
            <p className="font-display font-black text-accent text-[2.2vw]">1</p>
            <p className="font-body text-white text-[1.6vw] mt-[0.5vh] leading-snug">Acesso seguro, perfis e MFA</p>
          </div>
          <div>
            <p className="font-display font-black text-accent text-[2.2vw]">2</p>
            <p className="font-body text-white text-[1.6vw] mt-[0.5vh] leading-snug">Cadastros do órgão e dos servidores</p>
          </div>
          <div>
            <p className="font-display font-black text-accent text-[2.2vw]">3</p>
            <p className="font-body text-white text-[1.6vw] mt-[0.5vh] leading-snug">Folha, holerites, guias e eSocial</p>
          </div>
          <div>
            <p className="font-display font-black text-accent text-[2.2vw]">4</p>
            <p className="font-body text-white text-[1.6vw] mt-[0.5vh] leading-snug">Ponto: importação AFD do relógio REP</p>
          </div>
          <div>
            <p className="font-display font-black text-accent text-[2.2vw]">5</p>
            <p className="font-body text-white text-[1.6vw] mt-[0.5vh] leading-snug">Portal do Servidor e requerimentos</p>
          </div>
          <div>
            <p className="font-display font-black text-accent text-[2.2vw]">6</p>
            <p className="font-body text-white text-[1.6vw] mt-[0.5vh] leading-snug">GED com assinatura eletrônica</p>
          </div>
          <div>
            <p className="font-display font-black text-accent text-[2.2vw]">7</p>
            <p className="font-body text-white text-[1.6vw] mt-[0.5vh] leading-snug">SST, treinamentos e avaliações</p>
          </div>
          <div>
            <p className="font-display font-black text-accent text-[2.2vw]">8</p>
            <p className="font-body text-white text-[1.6vw] mt-[0.5vh] leading-snug">Exportações, transparência e auditoria</p>
          </div>
        </div>
        <p className="font-body text-white/60 text-[1.5vw] mt-auto">
          Encerramento com teste cego: a banca opera o sistema livremente.
        </p>
      </div>
    </div>
  );
}
