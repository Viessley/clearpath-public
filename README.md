# ClearPath

**An AI-assisted guidance platform that helps Canadians and newcomers navigate complex government and institutional processes.**

🌐 **Live demo**: [clear-path-brown.vercel.app](https://clear-path-brown.vercel.app)

ClearPath walks users through fragmented institutional information using a structured decision-tree engine, with personalized AI support when a situation requires it. The first live use case is the Ontario driver's licence flow; the platform is designed to scale across government services, universities, and hospitals.

## Why I built this

The Canadian institutional landscape — government services, universities, hospitals — is full of fragmented information written for people who already know the answer. Citizens and newcomers alike spend hours bouncing between sites trying to figure out what applies to them, what they need, and what to do next.

ClearPath is the tool I wished existed: one entry point, structured paths, and AI guidance grounded in real official sources. It cuts through fragmentation instead of routing around it.

## Tech Stack

**Backend** (`clearpath-backend/`)
- Java 21, Spring Boot 4.1.0-M1
- PostgreSQL on Supabase
- Spring Security, JWT, OAuth2 (Google sign-in)
- JPA / Hibernate
- Anthropic Claude Haiku 4.5 integration
- Deployed on Render

**Frontend** (`clearpath-frontend/`)
- React + Vite
- TailwindCSS
- Deployed on Vercel

## Architecture Highlights

- **Stateless backend** — frontend manages session state across the decision tree flow
- **Decision tree as natural workflow engine** — no separate workflow library needed
- **DTO pattern** over raw `Map` casting for type safety
- **RAG knowledge base** (in active development) to ground AI responses in official content

## Project Status

✅ **Phase 1 MVP** — Deployed and validated (Jan – Apr 2026)  
🚧 **Phase 2** — In active development (May – Aug 2026)
- RAG knowledge base for AI grounding
- Decision tree migration from hardcoded Java to database-driven
- Admin panel for content management

## Author

**Zhida Wang (Wesley)** — Sole developer (backend, frontend, architecture, UX, content).

CET Computing Science · Algonquin College · Ottawa, Canada  
[LinkedIn](https://www.linkedin.com/in/zhida-wang-6715b6213) · [Demo](https://clear-path-brown.vercel.app)
