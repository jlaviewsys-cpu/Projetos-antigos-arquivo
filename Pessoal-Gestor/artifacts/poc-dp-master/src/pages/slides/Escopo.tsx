export default function Escopo() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg">
      <div className="absolute top-0 left-0 h-full w-[0.6vw] bg-accent" />
      <div className="relative z-10 h-full px-[7vw] py-[9vh] flex flex-col">
        <p className="font-body text-primary/60 text-[1.5vw] font-semibold uppercase tracking-[0.2em]">
          Escopo funcional
        </p>
        <h2 className="font-display font-bold text-primary text-[3.8vw] tracking-tight mt-[1.5vh]">
          Doze módulos integrados
        </h2>
        <div className="grid grid-cols-3 gap-[1.2vw] mt-[6vh]">
          <div className="bg-white shadow-sm px-[1.6vw] py-[2.4vh]">
            <p className="font-display font-bold text-text text-[1.6vw]">Folha de pagamento</p>
            <p className="font-body text-muted text-[1.5vw] mt-[0.5vh]">INSS, IRRF, FGTS, holerites, férias, 13º, rescisões</p>
          </div>
          <div className="bg-white shadow-sm px-[1.6vw] py-[2.4vh]">
            <p className="font-display font-bold text-text text-[1.6vw]">Ponto e frequência</p>
            <p className="font-body text-muted text-[1.5vw] mt-[0.5vh]">Importação AFD (Portaria 671) e espelho de ponto</p>
          </div>
          <div className="bg-white shadow-sm px-[1.6vw] py-[2.4vh]">
            <p className="font-display font-bold text-text text-[1.6vw]">eSocial</p>
            <p className="font-body text-muted text-[1.5vw] mt-[0.5vh]">Eventos assinados com certificado digital A1</p>
          </div>
          <div className="bg-white shadow-sm px-[1.6vw] py-[2.4vh]">
            <p className="font-display font-bold text-text text-[1.6vw]">Requerimentos</p>
            <p className="font-body text-muted text-[1.5vw] mt-[0.5vh]">Fluxo eletrônico de abertura, análise e decisão</p>
          </div>
          <div className="bg-white shadow-sm px-[1.6vw] py-[2.4vh]">
            <p className="font-display font-bold text-text text-[1.6vw]">Portal do Servidor</p>
            <p className="font-body text-muted text-[1.5vw] mt-[0.5vh]">Autoatendimento: holerites, ponto e benefícios</p>
          </div>
          <div className="bg-white shadow-sm px-[1.6vw] py-[2.4vh]">
            <p className="font-display font-bold text-text text-[1.6vw]">GED</p>
            <p className="font-body text-muted text-[1.5vw] mt-[0.5vh]">Documentos com assinatura eletrônica e imutabilidade</p>
          </div>
          <div className="bg-white shadow-sm px-[1.6vw] py-[2.4vh]">
            <p className="font-display font-bold text-text text-[1.6vw]">SST e Capacitação</p>
            <p className="font-body text-muted text-[1.5vw] mt-[0.5vh]">ASOs, ocorrências, treinamentos e avaliações</p>
          </div>
          <div className="bg-white shadow-sm px-[1.6vw] py-[2.4vh]">
            <p className="font-display font-bold text-text text-[1.6vw]">Benefícios</p>
            <p className="font-body text-muted text-[1.5vw] mt-[0.5vh]">Concessão e histórico por funcionário</p>
          </div>
          <div className="bg-white shadow-sm px-[1.6vw] py-[2.4vh]">
            <p className="font-display font-bold text-text text-[1.6vw]">Integrações</p>
            <p className="font-body text-muted text-[1.5vw] mt-[0.5vh]">Exportação contábil e Portal da Transparência</p>
          </div>
        </div>
      </div>
    </div>
  );
}
