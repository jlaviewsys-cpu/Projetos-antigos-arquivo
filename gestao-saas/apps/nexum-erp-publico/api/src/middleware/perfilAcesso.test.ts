import { describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import { bloquearEscritaDeAuditor } from "./perfilAcesso.js";

function mockReq(metodo: string, papel?: string): Request {
  return { method: metodo, header: (nome: string) => (nome === "x-papel-acesso" ? papel : undefined) } as unknown as Request;
}

function mockRes(): Response {
  const res: Partial<Response> = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res as Response;
}

describe("bloquearEscritaDeAuditor (R33)", () => {
  it("bloqueia POST de um auditor", () => {
    const req = mockReq("POST", "AUDITOR");
    const res = mockRes();
    const next = vi.fn();
    bloquearEscritaDeAuditor(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("bloqueia DELETE de um auditor", () => {
    const req = mockReq("DELETE", "AUDITOR");
    const res = mockRes();
    const next = vi.fn();
    bloquearEscritaDeAuditor(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
  });

  it("permite GET de um auditor", () => {
    const req = mockReq("GET", "AUDITOR");
    const res = mockRes();
    const next = vi.fn();
    bloquearEscritaDeAuditor(req, res, next);
    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  it("permite POST de um perfil que não é auditor", () => {
    const req = mockReq("POST", "ADMIN");
    const res = mockRes();
    const next = vi.fn();
    bloquearEscritaDeAuditor(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it("permite POST quando nenhum perfil é informado (compatibilidade com chamadas sem o header)", () => {
    const req = mockReq("POST");
    const res = mockRes();
    const next = vi.fn();
    bloquearEscritaDeAuditor(req, res, next);
    expect(next).toHaveBeenCalled();
  });
});
