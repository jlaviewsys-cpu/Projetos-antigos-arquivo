// api/src/performance/buffer.ts — buffer circular em memória do processo com os últimos
// acessos reais à API (método, caminho, status, duração medida). Reinicia a cada deploy/restart
// — suficiente para o cenário de demonstração do R36 (não precisa sobreviver a reinícios).
import type { RegistroAcesso } from "@gestao/types";

const CAPACIDADE_MAXIMA = 1000;
const registros: RegistroAcesso[] = [];

export function registrarAcesso(registro: RegistroAcesso) {
  registros.push(registro);
  if (registros.length > CAPACIDADE_MAXIMA) registros.shift();
}

export function obterAcessos(limite = 100): RegistroAcesso[] {
  return registros.slice(-limite).reverse();
}

export function obterTodosAcessos(): RegistroAcesso[] {
  return registros;
}
