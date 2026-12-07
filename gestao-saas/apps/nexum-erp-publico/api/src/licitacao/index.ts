// api/src/licitacao — API pública de licitação e pregão eletrônico interno (R43).
export { avaliarLance, montarAta } from "./motor.js";
export {
  abrirSessao,
  adjudicar,
  criarLicitacao,
  encerrarSessao,
  homologar,
  listarLicitacoes,
  obterAta,
  registrarLance,
  type ResultadoLicitacao,
} from "./persistencia.js";
