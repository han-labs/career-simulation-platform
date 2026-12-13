param(
    [switch]$StagedOnly,
    [string]$PathFilter = ""
)

$ErrorActionPreference = "Stop"

$repoRoot = (git rev-parse --show-toplevel 2>$null)
if (-not $repoRoot) {
    Write-Error "Must be run inside a git repository."
    exit 1
}
Set-Location $repoRoot

$files = if ($StagedOnly) {
    git diff --cached --name-only --diff-filter=ACM
} else {
    git ls-files
}

if (-not $files) {
    Write-Host "Check-NoSecrets: No files to inspect."
    exit 0
}

$bWord = "(?<![A-Za-z0-9_])"
$pGoogle = $bWord + "AI" + "za[0-9A-Za-z_-]{25,}"
$pOpenAi = $bWord + "s" + "k-(?:proj-|svcacct-)?[0-9A-Za-z]{20,}"
$pGroq   = $bWord + "g" + "sk_[0-9A-Za-z]{20,}"
$pResend = $bWord + "r" + "e_[0-9A-Za-z]{8,}_[0-9A-Za-z_]{12,}"
$pPriv   = "-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE " + "KEY-----"
$combinedPattern = "(?:$pGoogle|$pOpenAi|$pGroq|$pResend|$pPriv)"

$binaryExtensions = @(
    ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".woff", ".woff2", ".ttf", ".eot",
    ".pdf", ".zip", ".jar", ".class", ".wav", ".mp3", ".webm", ".exe", ".dll"
)

$violations = New-Object System.Collections.Generic.List[string]

foreach ($relPath in $files) {
    if ([string]::IsNullOrWhiteSpace($relPath)) { continue }
    if ($PathFilter -and -not ($relPath -like "*$PathFilter*")) { continue }

    $leaf = Split-Path -Path $relPath -Leaf
    if ($leaf -match '^\.env(\..+)?$' -and $leaf -notin @(".env.example", ".env.template", ".env.local.example")) {
        $violations.Add("Tracked/staged environment file forbidden: $relPath")
        continue
    }

    $ext = [System.IO.Path]::GetExtension($relPath).ToLowerInvariant()
    if ($binaryExtensions -contains $ext) { continue }
    if (-not (Test-Path -LiteralPath $relPath -PathType Leaf)) { continue }

    $matches = Select-String -LiteralPath $relPath -Pattern $combinedPattern -CaseSensitive -AllMatches -ErrorAction SilentlyContinue
    if ($matches) {
        foreach ($m in $matches) {
            $violations.Add("${relPath}:$($m.LineNumber): Potential secret/key pattern matched")
        }
    }
}

if ($violations.Count -gt 0) {
    Write-Host "Check-NoSecrets FAILED ($($violations.Count) finding(s)):" -ForegroundColor Red
    foreach ($v in $violations) {
        Write-Host "  - $v" -ForegroundColor Red
    }
    exit 1
}

Write-Host "Check-NoSecrets PASSED: zero real secrets or .env files found across $(@($files).Count) files." -ForegroundColor Green
exit 0
