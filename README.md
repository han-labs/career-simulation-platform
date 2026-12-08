# JobVibe

Beyond the CV. Experience the role.

HCM-UTE Group 12 · Career quizzes, practical job experiences, employer analytics, and AI-assisted career guidance.

## Quick start

On Windows, start Docker Desktop in Linux container mode and open PowerShell. Git and Docker are enough to start the app.

```powershell
git clone https://github.com/han-labs/career-simulation-platform.git
cd career-simulation-platform
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\JobVibe.ps1 Start
```

Open [localhost:8080](http://localhost:8080). Run Start from the checkout that contains the version you want to build. For an existing 8080 stack owned by another checkout, follow the local Docker guide below. A fresh database includes four Career Quizzes and the HR and Student demo accounts below.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\JobVibe.ps1 Status
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\JobVibe.ps1 Stop
```

Stop preserves your database and uploads. For port conflicts or existing data, see the [local Docker guide](docs/deployment/local-compose.md).

## Demo accounts

Sign in at [/account](http://localhost:8080/account). Use these credentials for local demos only.

| Role | Email | Password | Available in |
| --- | --- | --- | --- |
| Enterprise | `hr@jobvibe.test` | `JobVibeDemo!2026` | Created by Start |
| Student | `student@jobvibe.test` | `JobVibeDemo!2026` | Created by Start |
| Admin | `admin@gmail.com` | `admin1234567` | Existing Group 12 demo database |
| Student | `student01@gmail.com` | `student123456` | Existing Group 12 demo database |

**Admin test:** Sign in with the Admin account and open [Admin Studio](http://localhost:8080/admin). For a fresh database, ask the team to provision an Admin account.

Other demo pages: [Enterprise Analytics](http://localhost:8080/enterprise/analytics) · [Student Profile](http://localhost:8080/dashboard) · [Career Quizzes](http://localhost:8080/assessment) · [Jobs](http://localhost:8080/simulations). Test invitations are delivered in-app.

**Install JobVibe:** Open the production build at localhost or on HTTPS. In Android Chrome, use the menu to install the app. In iPhone Safari, choose Share → Add to Home Screen. After the first online visit, reopen a page without a connection to see the retry screen. Close all JobVibe tabs and app windows to activate a waiting update.

Google sign-in and live AI require separate provider configuration. See [.env.example](.env.example) for settings and keep your local `.env` private.

## Jobi setup

In Admin Studio, choose **AI Agents → Create Agent → Use Jobi setup**. Select or add a tested model, save the draft, run Preview, then publish and activate it for students. See the [local Jobi setup](docs/deployment/local-compose.md#configure-jobi-for-local-review) for the KB starter and test questions.

## Developer checks

Requires Node.js 22 and Java 17. Build the frontend first for the gateway tests.

```powershell
cd frontend
npm ci
npm run check

cd ..\backend
.\mvnw.cmd verify
```

[Requirements](docs/requirements/README.md) · [API contracts](docs/api/README.md) · [AI usage](AI_USAGE.md)
