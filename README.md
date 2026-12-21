# JobVibe

> **Project on Software Engineering (POSE)**  
> Huynh Gia Han - 23110019  
> Mai Tran Thuy Trang - 23110065

**Beyond the CV. Experience the role.**

An IT recruitment platform with hands-on **Job Explore** role previews, structured **3-pillar AI fit evaluation**, and bilingual **EN/VI** workflows.

Live Web at: https://jobvibe.cv

![Java 17](https://img.shields.io/badge/Java-17-ED8B00?logo=openjdk&logoColor=white)
![Spring Boot 3.5.14](https://img.shields.io/badge/Spring%20Boot-3.5.14-6DB33F?logo=springboot&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite 8](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![PostgreSQL 17 + pgvector](https://img.shields.io/badge/PostgreSQL-17%20%2B%20pgvector-4169E1?logo=postgresql&logoColor=white)
![Nginx 1.29](https://img.shields.io/badge/Nginx-1.29-009639?logo=nginx&logoColor=white)
![Docker Compose](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

## Overview

Traditional hiring relies almost exclusively on static CVs before an interview. **JobVibe** embeds practical **Job Explore** work tasks and brief screening checks directly into curated IT job postings so candidates experience real day-to-day responsibilities before applying, while giving recruiters structured work evidence alongside CVs.

* **Candidates:** Search and filter IT openings (`CV + Job Explore` or `CV-only`), explore enriched company pages, follow companies, manage CVs and profiles, complete optional **Career Quizzes** (`RIASEC`, `Interests`, `Abilities`, `Work Activities`), track application progress, and chat with **Jobi** (with optional voice input).
* **Enterprise HR:** Build structured job posts and Job Explore tasks from a JD via a 4-step wizard (with optional AI assistance), review applicants with **ATS CV–JD matching**, rubric-based work summaries, and screening takeaways (with deterministic fallbacks), and send invitations or feedback via configured SMTP/Resend or in-app notifications.
* **Admins:** Manage versioned Knowledge Bases (`pgvector`), configure and preview agents in **Agent Builder** (**Jobi**), manage voice transcription connections, and monitor token/cost metering across 5 functional AI regions in **Admin Studio**.

## System Architecture

![JobVibe System Architecture](docs/architecture/jobvibe-system-architecture.png)

*Containerized Nginx edge gateway routing a React 19 / Vite 8 PWA frontend and a Spring Boot 3.5 modular monolith (Java 17, Flyway `V1–V54`) backed by PostgreSQL 17 (`pgvector`), private asset storage, and backend-owned AI, STT, email, and OAuth2 adapters.*

---

## Quick Start

### Prerequisites

* **Windows** with **PowerShell** and **Docker Desktop** running in **Linux container mode** (recommended for the automated helper script; macOS/Linux users can run equivalent `docker compose` commands manually).
* **Git**, stable network access on first build (to pull Docker images and resolve Maven/npm dependencies), and an accurate system clock.
* Available loopback ports: `8080` (gateway), `3000` (frontend), `8081` (backend), and `5433` (PostgreSQL).

### Start locally

```powershell
git clone https://github.com/han-labs/career-simulation-platform.git
cd career-simulation-platform
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\JobVibe.ps1 Start
```

Open [http://localhost:8080](http://localhost:8080).

On first run on a clean machine, `Start` initializes `.env` from [.env.example](.env.example) with fresh local secrets, applies PostgreSQL migrations (`V1–V54`), and automatically runs the local fixture bootstrap so you immediately get:
* **4 published Career Quizzes** (`RIASEC`, `Interests`, `Abilities`, `Work Activities`)
* **Seeded Vietnam IT companies & job catalog** (`CV-only` and `CV + Job Explore` roles)
* **Approved `JobVibe Demo Company`** with 3 showcase IT roles (`Backend Developer Intern`, `AI Engineer Intern`, `AI Engineer Senior`) and demo `hr@jobvibe.test` / `student@jobvibe.test` accounts

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\JobVibe.ps1 Status
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\JobVibe.ps1 Stop
```

`Stop` preserves your PostgreSQL database and uploaded assets. For checkout switching, port conflicts, or restoring an existing `careersimfresh` volume, see the [local Docker guide](docs/deployment/local-compose.md).

---

## Demo Accounts & Key Routes

Sign in at [/account](http://localhost:8080/account). Credentials below are strictly for local demos.

| Role | Email | Password | Availability |
| --- | --- | --- | --- |
| Enterprise | `hr@jobvibe.test` | `JobVibeDemo!2026` | Auto-created by `Start` (`JobVibe Demo Company`) |
| Student | `student@jobvibe.test` | `JobVibeDemo!2026` | Auto-created by `Start` (enriched profile & sample saves) |
| Admin | `admin@gmail.com` | `admin1234567` | Existing team DB snapshot (provision Admin manually on a fresh DB) |
| Student | `student01@gmail.com` | `student123456` | Existing team DB snapshot |

* **Key pages:** [Jobs](http://localhost:8080/simulations) · [Career Quizzes](http://localhost:8080/assessment) · [Student Profile](http://localhost:8080/dashboard) · [Candidates & evaluation](http://localhost:8080/enterprise/analytics) · [Admin Studio](http://localhost:8080/admin).
* **Admin testing:** Sign in with an `ADMINISTRATOR` account and open `/admin`. On a brand-new empty database, ask the team to provision an Admin account (or promote a local user row in PostgreSQL).
* **Email & notifications:** Candidate status updates and invitations are always delivered in-app by default; real email delivery activates once HR configures **SMTP** or **Resend** inside **Email settings**.

---

## AI Providers, Jobi & Optional Integrations

External LLM calls, embeddings, voice STT, and Google sign-in default to disabled/fallback-safe locally. Configure keys privately in `.env` (see [.env.example](.env.example); never commit real keys) or via **Admin Studio**:

* **Jobi setup:** In **Admin Studio → AI Agents → Create Agent → Use Jobi setup**, select or configure a tested model connection, save the draft, test with **Preview**, then publish and activate for students. See the [local Jobi setup guide](docs/deployment/local-compose.md#configure-jobi-for-local-review) for KB starter setup and optional Groq/OpenAI Voice STT configuration.
* **Google Sign-In (OIDC):** See [Google identity setup](docs/testing/google-identity.md).

---

## Install JobVibe (PWA)

Open [http://localhost:8080](http://localhost:8080) (or an HTTPS deployment). On Android Chrome, choose **Install app** from the browser menu; on iPhone Safari, choose **Share → Add to Home Screen**. After an online visit, offline visits show the retry shell. Close all JobVibe tabs/windows to activate a waiting service worker update.

---

## Developer Checks

Requires **Node.js 22**, **Java 17**, and **Docker running** (for backend Testcontainers integration tests). Build the frontend with `VITE_CORE_V2_ENABLED=true` first so `frontend/dist` exists for backend gateway tests:

```powershell
cd frontend
npm ci
$env:VITE_CORE_V2_ENABLED = 'true'
npm run check

cd ..\backend
.\mvnw.cmd verify
```

---

## Documentation

* [Architecture Overview](docs/architecture/README.md)
* [Local Docker & Jobi Setup](docs/deployment/local-compose.md)
* [Requirements & Traceability](docs/requirements/README.md)
* [API Contracts](docs/api/README.md)
* [AI Usage Notes](AI_USAGE.md)
