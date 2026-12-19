# Shared helpers for the xFlow AI Windows/IIS scripts (PowerShell 5.1, Windows Server 2016+).
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$Xflow = @{
    Root     = 'C:\xflow'
    App      = 'C:\xflow\app'
    Data     = 'C:\xflow\data'
    Backups  = 'C:\xflow\backups'
    Scripts  = 'C:\xflow\scripts'
    Setup    = 'C:\xflow\setup'
    Site     = 'xflow'
    AppPool  = 'xflow'
    Database = 'XFlowWebsite'
}
$Xflow.Settings = Join-Path $Xflow.App 'appsettings.Production.json'

function Write-Step([string]$Text) { Write-Host "`n==> $Text" -ForegroundColor Cyan }
function Write-Warn([string]$Text) { Write-Host "[!] $Text" -ForegroundColor Yellow }

function Assert-Admin {
    $p = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
    if (-not $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
        throw 'Hay chay PowerShell bang quyen Administrator (Run as administrator).'
    }
}

# Local SQL Server instance: named SQLEXPRESS first, then the default instance.
function Get-SqlInstance {
    if (Get-Service -Name 'MSSQL$SQLEXPRESS' -ErrorAction SilentlyContinue) { return '.\SQLEXPRESS' }
    if (Get-Service -Name 'MSSQLSERVER' -ErrorAction SilentlyContinue) { return '.' }
    return $null
}

# Windows service account of the SQL instance (needs write access to the backup folder).
function Get-SqlServiceAccount([string]$Instance) {
    if ($Instance -eq '.' -or $Instance -eq 'localhost') { return 'NT Service\MSSQLSERVER' }
    return 'NT Service\MSSQL$' + ($Instance.Split('\')[-1])
}

# Runs T-SQL as the current Windows user (Integrated Security).
function Invoke-Sql([string]$Instance, [string]$Query, [string]$Database = 'master', [int]$Timeout = 600) {
    $cs = "Server=$Instance;Database=$Database;Integrated Security=True;TrustServerCertificate=True"
    $conn = New-Object System.Data.SqlClient.SqlConnection $cs
    try {
        $conn.Open()
        $cmd = $conn.CreateCommand()
        $cmd.CommandText = $Query
        $cmd.CommandTimeout = $Timeout
        return $cmd.ExecuteScalar()
    } finally { $conn.Dispose() }
}

function Read-XflowSettings {
    if (-not (Test-Path $Xflow.Settings)) { throw "Khong tim thay $($Xflow.Settings). Hay chay install.ps1 truoc." }
    return Get-Content $Xflow.Settings -Raw -Encoding UTF8 | ConvertFrom-Json
}

# GET http://127.0.0.1/api/health through the site's 127.0.0.1 binding.
function Test-XflowHealth([int]$Tries = 30) {
    for ($i = 0; $i -lt $Tries; $i++) {
        try {
            $req = [Net.HttpWebRequest]::Create('http://127.0.0.1/api/health')
            $req.AllowAutoRedirect = $false
            $req.Timeout = 15000
            $res = $req.GetResponse()
            $ok = [int]$res.StatusCode -eq 200
            $res.Close()
            if ($ok) { return $true }
        } catch { }
        Start-Sleep -Seconds 5
    }
    return $false
}

function Grant-Acl([string]$Path, [string]$Identity, [string]$Rights) {
    # (OI)(CI) = inherit to files and folders
    & icacls.exe $Path /grant "${Identity}:(OI)(CI)$Rights" /T /C /Q | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "icacls failed for $Identity on $Path" }
}
