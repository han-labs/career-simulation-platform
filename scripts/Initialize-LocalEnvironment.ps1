param(
    [string]$EnvironmentFile = (Join-Path (Split-Path $PSScriptRoot -Parent) '.env')
)

$ErrorActionPreference = 'Stop'
$templatePath = Join-Path (Split-Path $PSScriptRoot -Parent) '.env.example'
$environmentPath = [IO.Path]::GetFullPath($EnvironmentFile)
function New-LocalSecret {
    $bytes = New-Object byte[] 32
    $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $generator.GetBytes($bytes) }
    finally { $generator.Dispose() }
    return [Convert]::ToBase64String($bytes)
}

if (Test-Path -LiteralPath $environmentPath) {
    $contents = [IO.File]::ReadAllText($environmentPath)
} else {
    $contents = [IO.File]::ReadAllText($templatePath)
    $contents = $contents -replace '(?m)^POSTGRES_PASSWORD=[^\r\n]*', ('POSTGRES_PASSWORD=' + (New-LocalSecret))
}
$updated = $false
foreach ($keyName in @('JWT_SIGNING_KEY', 'AGENT_MODEL_CREDENTIAL_KEY')) {
    $keyLine = [regex]::Match($contents, ('(?m)^' + $keyName + '=([^\r\n]*)'))
    $encodedKey = $keyLine.Groups[1].Value.Trim().Trim('"').Trim("'")
    if (-not [string]::IsNullOrWhiteSpace($encodedKey)) {
        try { $keyBytes = [Convert]::FromBase64String($encodedKey) }
        catch { throw "Existing $keyName is not base64. Correct it privately; no values were changed." }
        if ($keyBytes.Length -lt 32 -or ($keyName -eq 'AGENT_MODEL_CREDENTIAL_KEY' -and $keyBytes.Length -ne 32)) {
            throw "Existing $keyName has the wrong decoded length. No values were changed."
        }
        continue
    }
    $replacement = $keyName + '=' + (New-LocalSecret)
    if ($keyLine.Success) {
        $contents = $contents.Remove($keyLine.Index, $keyLine.Length).Insert($keyLine.Index, $replacement)
    } else {
        $contents = $contents.TrimEnd("`r", "`n") + "`r`n" + $replacement + "`r`n"
    }
    $updated = $true
}
if ($updated) {
    [IO.File]::WriteAllText($environmentPath, $contents, (New-Object System.Text.UTF8Encoding($false)))
    Write-Output 'Missing local keys initialized. Other settings preserved.'
} else {
    Write-Output 'Existing .env and stable local keys preserved.'
}
