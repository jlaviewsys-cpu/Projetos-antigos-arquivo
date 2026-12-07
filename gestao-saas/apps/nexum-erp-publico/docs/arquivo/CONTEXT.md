# 📖 CONTEXTO GERAL DO PROJETO

**Leia isso antes de qualquer sessão de desenvolvimento.**

---

## 🎯 Objetivo

Desenvolver uma **prova de conceito (MVP)** de um **SaaS de gestão integrada** para São Paulo Previdência (SPPREV).

## 📋 Requisitos do Projeto

- Sistema web de gestão corporativa
- Gestão integrada de negócios, serviços e operações
- Acesso por módulos (admin, gestão, relatórios)
- API escalável (SaaS)
- Interface intuitiva (React)

## 🛠 Stack Técnico

| Camada | Tecnologia |
|--------|-----------|
| **Frontend** | React + TypeScript |
| **Backend** | Node.js + Express |
| **Database** | PostgreSQL |
| **Autenticação** | JWT |
| **Deploy** | Vercel (frontend) + Railway/Heroku (backend) |
| **CI/CD** | GitHub Actions |

## 🔑 Decisões Arquiteturais

> Ver `DECISIONS.md` para detalhes

### Backend
- API REST (simples, sem GraphQL no MVP)
- Estrutura modular (routes, controllers, services, models)
- Autenticação via JWT

### Frontend
- Componentes reutilizáveis
- Estado global com Context API (ou Redux depois)
- Design system simples (Tailwind CSS)

## 📊 Status Atual

**Fase:** Estrutura + MVP  
**Data de início:** 2026-07-08  
**Deadline:** A definir com cliente

## 👥 Equipe

- **Dev 1 (Você):** Responsável por backend + integração
- **Dev 2 (Sócio):** Responsável por frontend + UX
- *(Pode haver sobreposição conforme necessário)*

## 🔄 Workflow

1. **Inicio de sesão:** Ler `CONTEXT.md` + `STATUS.md`
2. **Desenvolvimento:** Trabalhar nas tasks em `PROGRESSO.md`
3. **Final de sessão:** Atualizar `STATUS.md` + `DECISIONS.md`
4. **Commit:** `git commit -m "feat/fix/docs: ..."`

## ⚠️ Próximos Passos

- [ ] Setup local (backend + frontend)
- [ ] Estrutura de pastas
- [ ] Autenticação básica
- [ ] Primeira API endpoint
- [ ] Dashboard inicial

---

**Última atualização:** 2026-07-08  
**Próxima revisão:** Quando tiver 1 semana de desenvolvimento
