param(
    [ValidateSet('Start','Stop','Status')][string]$Action = 'Start',
    [ValidatePattern('^[a-z0-9][a-z0-9_-]*$')][string]$ProjectName = 'careersimfresh',
    [string]$EnvironmentFile = (Join-Path (Split-Path $PSScriptRoot -Parent) '.env')
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
$envPath = [IO.Path]::GetFullPath($EnvironmentFile)
$composeArgs = @('compose', '--project-directory', $repo, '--env-file', $envPath, '-p', $ProjectName, '-f', (Join-Path $repo 'docker-compose.yml'))

function Invoke-JobVibeCompose {
    docker @composeArgs @args
    if ($LASTEXITCODE -ne 0) { throw ('Docker Compose failed: ' + $args[0]) }
}

$dockerSocket = docker context inspect --format '{{.Endpoints.docker.Host}}'
if ($LASTEXITCODE -ne 0) { throw 'Start Docker Desktop before running JobVibe.' }
if ($env:DOCKER_HOST) { $dockerSocket = $env:DOCKER_HOST }
if ($dockerSocket -notmatch '^(npipe:|unix:)') { throw 'JobVibe local startup requires a local Docker engine.' }

if ($ProjectName -eq 'careersimfresh') {
    $gatewayIds = @(docker ps --all --filter "label=com.docker.compose.project=$ProjectName" --filter 'label=com.docker.compose.service=gateway' --format '{{.ID}}')
    if ($LASTEXITCODE -ne 0) { throw 'Could not check which checkout owns the local Docker project.' }
    if ($gatewayIds.Count -gt 1) { throw 'Multiple gateways found for the shared local project.' }
    if ($gatewayIds.Count -eq 1) {
        $gateway = docker inspect $gatewayIds[0] | ConvertFrom-Json
        if ($LASTEXITCODE -ne 0) { throw 'Could not check the local gateway checkout.' }
        $gatewayCheckout = $gateway.Config.Labels.'com.docker.compose.project.working_dir'
        if (-not $gatewayCheckout -or [IO.Path]::GetFullPath($gatewayCheckout) -ne [IO.Path]::GetFullPath($repo)) {
            throw "The shared local project belongs to '$gatewayCheckout'. Run JobVibe.ps1 from that checkout."
        }
    }
}

if ($Action -eq 'Start') {
    if (-not (Test-Path -LiteralPath $envPath)) {
        $volumes = docker volume ls --format '{{.Name}}'
        if ($LASTEXITCODE -ne 0) { throw 'Could not check the existing Docker volumes.' }
        if ($volumes -contains ("${ProjectName}_career_simulation_postgres_data")) {
            throw 'This project already has a database volume. Reuse its existing .env or pass -EnvironmentFile with its original settings.'
        }
    }
    & (Join-Path $PSScriptRoot 'Initialize-LocalEnvironment.ps1') -EnvironmentFile $envPath
}

if ($Action -eq 'Stop') { Invoke-JobVibeCompose stop; return }
if ($Action -eq 'Status') { Invoke-JobVibeCompose ps; return }

# Read the resolved configuration privately. Printing it would expose credentials.
$config = Invoke-JobVibeCompose config --format json | ConvertFrom-Json
$backend = $config.services.backend.environment
$frontend = $config.services.frontend.build.args
if ($backend.SPRING_PROFILES_ACTIVE -ne 'local' -or $backend.LOCAL_DEMO_MODE -ne 'false' -or
    $backend.CORE_V2_ENABLED -ne 'true' -or $frontend.VITE_CORE_V2_ENABLED -ne 'true' -or
    $backend.AGENT_PLATFORM_ENABLED -ne 'true' -or $frontend.VITE_AGENT_PLATFORM_ENABLED -ne 'true') {
    throw 'Use the local profile, LOCAL_DEMO_MODE=false, and enable both Core and Agent Platform flags in .env.'
}
foreach ($service in @('postgres','backend','frontend','gateway')) {
    if (@($config.services.$service.ports | Where-Object { $_.host_ip -ne '127.0.0.1' }).Count -gt 0) {
        throw 'Local demo setup requires loopback-only ports.'
    }
}
if ($frontend.VITE_API_BASE_URL -ne '/api') { throw 'Set VITE_API_BASE_URL=/api for the shared gateway.' }
$gatewayPort = $config.services.gateway.ports[0].published
if ($ProjectName -eq 'careersimfresh' -and $gatewayPort -ne '8080') {
    throw 'The shared local project uses port 8080. Set GATEWAY_PORT=8080 in .env and clear any conflicting shell override.'
}

Invoke-JobVibeCompose up -d --wait --wait-timeout 60 postgres
$pgContainer = Invoke-JobVibeCompose ps -q postgres
$inspected = docker inspect $pgContainer | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or $inspected.Config.Labels.'com.docker.compose.project' -ne $ProjectName -or
    $inspected.Config.Labels.'com.docker.compose.service' -ne 'postgres') {
    throw 'Unexpected PostgreSQL container; demo setup stopped.'
}

function Read-JobVibeDatabase([string]$Query) {
    $value = $Query | docker @composeArgs exec -T postgres sh -c 'psql -XAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
    if ($LASTEXITCODE -ne 0) { throw 'Could not verify the target PostgreSQL schema.' }
    return $value
}

# The previous main released V35/V36 without the independent V34 recruitment migration.
$historyExists = Read-JobVibeDatabase "SELECT to_regclass('public.flyway_schema_history') IS NOT NULL;"
$previousFlywaySetting = $env:FLYWAY_OUT_OF_ORDER
try {
    if ($historyExists -eq 't') {
        $needsRecruitmentMigration = Read-JobVibeDatabase @"
SELECT max(version::integer) IN (35, 36) AND count(*) FILTER (WHERE version = '34') = 0
FROM public.flyway_schema_history WHERE success AND version ~ '^[0-9]+$';
"@
        if ($needsRecruitmentMigration -eq 't') {
            Write-Output 'Applying the V34 recruitment migration to the existing V35/V36 local database.'
            $env:FLYWAY_OUT_OF_ORDER = 'true'
        }
    }
    Invoke-JobVibeCompose up -d --build --wait --wait-timeout 180
} finally {
    $env:FLYWAY_OUT_OF_ORDER = $previousFlywaySetting
}

$quizCount = Read-JobVibeDatabase "SELECT count(*) FROM assessment_type WHERE code IN ('RIASEC','INTERESTS','ABILITIES','WORK_ACTIVITIES') AND active_version_id IS NOT NULL;"
$demoCount = Read-JobVibeDatabase "SELECT count(*) FROM scenario WHERE slug='jobvibe-local-demo';"
if ($quizCount -ne '4' -or $demoCount -ne '1') {
    $serverId = Read-JobVibeDatabase 'SELECT system_identifier::text FROM pg_control_system();'
    if ($serverId -notmatch '^[0-9]+$') { throw 'Could not verify PostgreSQL identity.' }
    $skipQuiz = if ($quizCount -eq '4') { 'true' } else { 'false' }
    Invoke-JobVibeCompose run --rm --no-deps --build -e "LOCAL_US03_SYSTEM_IDENTIFIER=$serverId" -e "LOCAL_US03_SKIP_PUBLISHED=$skipQuiz" -e RUN_LOCAL_US03_BOOTSTRAP=true -e RUN_LOCAL_JOBVIBE_DEMO=true bootstrap
}
$health = Invoke-RestMethod -Uri "http://localhost:$gatewayPort/api/health" -TimeoutSec 15
if (-not $health.success) { throw 'JobVibe did not pass the gateway health check.' }
$jobVibePage = Invoke-WebRequest -Uri "http://localhost:$gatewayPort/" -UseBasicParsing -TimeoutSec 15
if ($jobVibePage.Content -notmatch '<title>\s*JobVibe\b') {
    throw 'The gateway is serving a different frontend. Check docker compose ls and run Start from the JobVibe checkout.'
}
Write-Output "JobVibe is ready at http://localhost:$gatewayPort"
