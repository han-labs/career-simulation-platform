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

if ([System.IO.Path]::IsPathRooted($OutputPath)) {
    $resolvedOut = [System.IO.Path]::GetFullPath($OutputPath)
} else {
    $resolvedOut = [System.IO.Path]::GetFullPath((Join-Path $repoRoot $OutputPath))
}
$outDir = Split-Path -Path $resolvedOut -Parent
if (-not (Test-Path -LiteralPath $outDir)) {
    New-Item -ItemType Directory -Path $outDir -Force | Out-Null
}

function Invoke-PsqlLines {
    param(
        [string]$Sql
    )
    $raw = & docker exec $Container psql -U $User -d $Database -v ON_ERROR_STOP=1 --no-psqlrc -t -A -c $Sql
    if ($LASTEXITCODE -ne 0) {
        Write-Error "psql query failed against container '$Container'."
        exit 1
    }
    $lines = New-Object System.Collections.Generic.List[string]
    foreach ($line in @($raw)) {
        if (-not [string]::IsNullOrWhiteSpace($line)) {
            $lines.Add($line)
        }
    }
    return ,$lines.ToArray()
}

function Test-TableExists {
    param(
        [string]$QualifiedTable
    )
    [string[]]$result = @(Invoke-PsqlLines -Sql "SELECT COALESCE(to_regclass('$QualifiedTable') IS NOT NULL, false)::text;")
    return ($result.Length -gt 0 -and "$($result[0])".Trim() -eq "t")
}

Write-Host "Exporting sanitized snapshot from PostgreSQL container '$Container' db '$Database' (read-only, non-destructive)..."

# Exclude all credential, token-revocation, session, and secret-bearing tables from pg_dump
# so zero ciphertexts or orphaned FK credential_id values are ever written to the SQL output.
$excludedTables = @(
    "public.flyway_schema_history",
    "public.agent_model_credential",
    "public.user_session",
    "public.auth_token_revocation",
    "public.ai_feature_region_config",
    "public.enterprise_email_config",
    "public.agent_voice_selection",
    "public.agent_tts_selection"
)

$dumpArgs = @(
    "exec", $Container,
    "pg_dump", "-U", $User, "-d", $Database,
    "--data-only", "--inserts", "--on-conflict-do-nothing"
)
foreach ($tbl in $excludedTables) {
    $dumpArgs += "--exclude-table=$tbl"
}

$rawDump = & docker @dumpArgs
if ($LASTEXITCODE -ne 0) {
    Write-Error "pg_dump failed against container '$Container'."
    exit 1
}

$sqlLines = New-Object System.Collections.Generic.List[string]
$sqlLines.Add("-- Sanitized seed export generated at $(Get-Date -Format 'o') - credentials, ciphertexts, and tokens excluded.")
$sqlLines.Add("BEGIN;")

foreach ($line in @($rawDump)) {
    # Double-check pg_dump did not emit COPY/INSERT blocks for forbidden secret/credential tables.
    if ($line -match '(?i)^\s*(?:INSERT\s+INTO|COPY)\s+(?:public\.)?(?:agent_model_credential|user_session|auth_token_revocation|ai_feature_region_config|enterprise_email_config|agent_voice_selection|agent_tts_selection)\b') {
        Write-Error "ABORTED: Excluded table appeared in raw pg_dump output."
        exit 1
    }
    $sqlLines.Add($line)
}

# Re-emit non-secret metadata only for configuration tables that hold ciphertext/credential columns,
# hardcoding NULL for every ciphertext and credential_id column directly in SQL generation.
if (Test-TableExists "public.ai_feature_region_config") {
    $regionSql = "SELECT format('INSERT INTO public.ai_feature_region_config (region_key, display_name, description, provider, model_name, base_url, api_key_ciphertext, enabled, timeout_ms, updated_by, updated_at) VALUES (%s, %s, %s, %s, %s, %s, NULL, %s, %s, %s, %s) ON CONFLICT (region_key) DO UPDATE SET display_name = EXCLUDED.display_name, description = EXCLUDED.description, provider = EXCLUDED.provider, model_name = EXCLUDED.model_name, base_url = EXCLUDED.base_url, api_key_ciphertext = NULL, enabled = EXCLUDED.enabled, timeout_ms = EXCLUDED.timeout_ms, updated_by = EXCLUDED.updated_by, updated_at = EXCLUDED.updated_at;', quote_literal(region_key), quote_nullable(display_name), quote_nullable(description), quote_nullable(provider), quote_nullable(model_name), quote_nullable(base_url), CASE WHEN enabled THEN 'true' ELSE 'false' END, timeout_ms, COALESCE(updated_by::text, 'NULL'), quote_literal(updated_at::text) || '::timestamptz') FROM public.ai_feature_region_config ORDER BY region_key;"
    foreach ($stmt in (Invoke-PsqlLines -Sql $regionSql)) {
        $sqlLines.Add($stmt)
    }
}

if (Test-TableExists "public.enterprise_email_config") {
    $emailSql = "SELECT format('INSERT INTO public.enterprise_email_config (enterprise_id, provider, from_name, from_email, reply_to, smtp_host, smtp_port, smtp_username, smtp_password_enc, smtp_tls, resend_api_key_enc, updated_by, updated_at) VALUES (%s, ''DISABLED'', %s, %s, %s, %s, %s, %s, NULL, %s, NULL, %s, %s) ON CONFLICT (enterprise_id) DO UPDATE SET provider = ''DISABLED'', from_name = EXCLUDED.from_name, from_email = EXCLUDED.from_email, reply_to = EXCLUDED.reply_to, smtp_host = EXCLUDED.smtp_host, smtp_port = EXCLUDED.smtp_port, smtp_username = EXCLUDED.smtp_username, smtp_password_enc = NULL, smtp_tls = EXCLUDED.smtp_tls, resend_api_key_enc = NULL, updated_by = EXCLUDED.updated_by, updated_at = EXCLUDED.updated_at;', enterprise_id, quote_nullable(from_name), quote_nullable(from_email), quote_nullable(reply_to), quote_nullable(smtp_host), smtp_port, quote_nullable(smtp_username), CASE WHEN smtp_tls THEN 'true' ELSE 'false' END, COALESCE(updated_by::text, 'NULL'), quote_literal(updated_at::text) || '::timestamptz') FROM public.enterprise_email_config ORDER BY enterprise_id;"
    foreach ($stmt in (Invoke-PsqlLines -Sql $emailSql)) {
        $sqlLines.Add($stmt)
    }
}

if (Test-TableExists "public.agent_voice_selection") {
    $sqlLines.Add("INSERT INTO public.agent_voice_selection (singleton, credential_id) VALUES (true, NULL) ON CONFLICT (singleton) DO UPDATE SET credential_id = NULL;")
}

if (Test-TableExists "public.agent_tts_selection") {
    $ttsSql = "SELECT format('INSERT INTO public.agent_tts_selection (singleton, mode, model_name, voice, credential_id, reuse_voice_key, updated_by, updated_at) VALUES (true, %s, %s, %s, NULL, false, %s, %s) ON CONFLICT (singleton) DO UPDATE SET mode = EXCLUDED.mode, model_name = EXCLUDED.model_name, voice = EXCLUDED.voice, credential_id = NULL, reuse_voice_key = false, updated_by = EXCLUDED.updated_by, updated_at = EXCLUDED.updated_at;', quote_literal(CASE WHEN mode = 'DISABLED' THEN 'DISABLED' ELSE 'BROWSER' END), quote_nullable(model_name), quote_nullable(voice), COALESCE(updated_by::text, 'NULL'), quote_literal(updated_at::text) || '::timestamptz') FROM public.agent_tts_selection ORDER BY singleton;"
    foreach ($stmt in (Invoke-PsqlLines -Sql $ttsSql)) {
        $sqlLines.Add($stmt)
    }
}

$sqlLines.Add("COMMIT;")

[System.IO.File]::WriteAllLines($resolvedOut, $sqlLines, [System.Text.UTF8Encoding]::new($false))

# Verify zero raw key patterns or forbidden credential/session table writes exist in the exported SQL.
$bannedTables = Select-String -LiteralPath $resolvedOut -Pattern '(?i)^\s*(?:INSERT\s+INTO|COPY)\s+(?:public\.)?(?:agent_model_credential|user_session|auth_token_revocation|flyway_schema_history)\b' -ErrorAction SilentlyContinue
if ($bannedTables) {
    Remove-Item -LiteralPath $resolvedOut -Force -ErrorAction SilentlyContinue
    Write-Error "ABORTED: Forbidden credential/session table found in exported SQL!"
    exit 1
}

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
