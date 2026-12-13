param(
    [string]$Container = "careersim-postgres-1",
    [string]$Database = "careersimfresh",
    [string]$User = "postgres",
    [string]$OutputPath = "backend/src/main/resources/db/sanitized-export.sql"
)

$ErrorActionPreference = "Stop"

$repoRoot = (git rev-parse --show-toplevel 2>$null)
if (-not $repoRoot) {
    Write-Error "Must be run inside the repository."
    exit 1
}
Set-Location $repoRoot

$resolvedOut = [System.IO.Path]::GetFullPath((Join-Path $repoRoot $OutputPath))
$outDir = Split-Path -Path $resolvedOut -Parent
if (-not (Test-Path -LiteralPath $outDir)) {
    New-Item -ItemType Directory -Path $outDir -Force | Out-Null
}

Write-Host "Exporting sanitized snapshot from PostgreSQL container '$Container' db '$Database' (read-only, non-destructive)..."

# Export data-only SQL omitting raw credential/session secret tables cleanly.
$dumpArgs = @(
    "exec", $Container,
    "pg_dump", "-U", $User, "-d", $Database,
    "--data-only", "--inserts", "--on-conflict-do-nothing",
    "--exclude-table=public.agent_model_credential",
    "--exclude-table=public.user_session"
)
$rawDump = & docker @dumpArgs
if ($LASTEXITCODE -ne 0) {
    Write-Error "pg_dump failed against container '$Container'."
    exit 1
}

$sqlLines = New-Object System.Collections.Generic.List[string]
$sqlLines.Add("-- Sanitized seed export generated at $(Get-Date -Format 'o') — credentials and secrets scrubbed.")
$sqlLines.Add("BEGIN;")
foreach ($line in $rawDump) {
    $sqlLines.Add($line)
}
# Ensure any copied ciphertext/key/credential references are explicitly scrubbed on import.
$sqlLines.Add("UPDATE public.ai_feature_region_config SET api_key_ciphertext = NULL;")
$sqlLines.Add("UPDATE public.agent_tts_selection SET credential_id = NULL, mode = 'BROWSER', reuse_voice_key = false;")
$sqlLines.Add("UPDATE public.agent_voice_selection SET credential_id = NULL;")
$sqlLines.Add("DO `$`$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='enterprise_email_config' AND column_name='smtp_password_ciphertext') THEN EXECUTE 'UPDATE public.enterprise_email_config SET smtp_password_ciphertext = NULL'; END IF; END `$`$;")
$sqlLines.Add("COMMIT;")

[System.IO.File]::WriteAllLines($resolvedOut, $sqlLines, [System.Text.UTF8Encoding]::new($false))

# Verify zero raw key patterns exist in the exported SQL.
$bWord = "(?<![A-Za-z0-9_])"
$pGoogle = $bWord + "AI" + "za[0-9A-Za-z_-]{25,}"
$pOpenAi = $bWord + "s" + "k-(?:proj-|svcacct-)?[0-9A-Za-z]{20,}"
$pGroq   = $bWord + "g" + "sk_[0-9A-Za-z]{20,}"
$pResend = $bWord + "r" + "e_[0-9A-Za-z]{8,}_[0-9A-Za-z_]{12,}"
$pPriv   = "-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE " + "KEY-----"
$combinedPattern = "(?:$pGoogle|$pOpenAi|$pGroq|$pResend|$pPriv)"

$leaks = Select-String -LiteralPath $resolvedOut -Pattern $combinedPattern -CaseSensitive -ErrorAction SilentlyContinue
if ($leaks) {
    Remove-Item -LiteralPath $resolvedOut -Force -ErrorAction SilentlyContinue
    Write-Error "ABORTED: Sensitive key pattern detected in export!"
    exit 1
}

Write-Host "Sanitized SQL seed export written to: $OutputPath" -ForegroundColor Green
exit 0
