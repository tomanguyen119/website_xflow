# Shared helpers for the xFlow AI website scripts on Windows Server 2016+ (IIS 10, PowerShell 5.1).
# Dot-sourced by cai-dat.ps1, backup.ps1 and restore.ps1; not run on its own.
# ASCII only on purpose: Windows PowerShell 5.1 reads BOM-less files as ANSI.
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$Xflow = @{
    Root       = 'C:\xflow'
    App        = 'C:\xflow\app'
    AppPrev    = 'C:\xflow\app-previous'
    Data       = 'C:\xflow\data'
    Secrets    = 'C:\xflow\secrets'
    Backups    = 'C:\xflow\backups'
    Tools      = 'C:\xflow\tools'
    Logs       = 'C:\xflow\logs'
    Setup      = 'C:\xflow\setup'
    Site       = 'xflow'
    AppPool    = 'xflow'
    Database   = 'XFlowWebsite'
    HealthHost = 'xflow-health.localhost'   # extra host-header binding used only by the scripts (never conflicts with other sites)
}
$Xflow.Settings = Join-Path $Xflow.Secrets 'appsettings.Production.json'   # master copy, copied into app\ on every install

$script:LogFile = $null
function Start-XflowLog([string]$Name) {
    New-Item -ItemType Directory -Force -Path $Xflow.Logs | Out-Null
    $script:LogFile = Join-Path $Xflow.Logs ('{0}-{1}.log' -f $Name, (Get-Date -Format 'yyyyMMdd'))
    Get-ChildItem $Xflow.Logs -Filter "$Name-*.log" | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-90) } | Remove-Item -Force
}
function Write-Log([string]$Message, [string]$Color = '') {
    $line = '{0}  {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message
    if ($Color) { Write-Host $line -ForegroundColor $Color } else { Write-Host $line }
    if ($script:LogFile) { Add-Content -Path $script:LogFile -Value $line -Encoding UTF8 }
}
function Write-Step([string]$Text) { Write-Log "==> $Text" 'Cyan' }
function Write-Warn([string]$Text) { Write-Log "[!] $Text" 'Yellow' }

function Assert-Admin {
    $p = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
    if (-not $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
        throw 'Run this script in PowerShell opened with "Run as administrator".'
    }
}

# All local SQL Server instances, as connection "server" values ('.' for the default instance, '.\NAME' otherwise).
function Get-SqlInstances {
    $key = 'HKLM:\SOFTWARE\Microsoft\Microsoft SQL Server\Instance Names\SQL'
    if (-not (Test-Path $key)) { return @() }
    $names = (Get-Item $key).GetValueNames()
    return @($names | ForEach-Object { if ($_ -eq 'MSSQLSERVER') { '.' } else { ".\$_" } })
}

# Windows service account of a local SQL instance (needs write access to the backup folder).
function Get-SqlServiceAccount([string]$Instance) {
    $name = ($Instance -split '\\')[-1]
    if ($Instance -notmatch '\\' -or $name -eq 'MSSQLSERVER') { return 'NT Service\MSSQLSERVER' }
    return 'NT Service\MSSQL$' + $name
}

# Connection string for the current Windows user (Integrated Security, no SQL passwords anywhere).
function Get-SqlConnectionString([string]$Instance, [string]$Database = 'master') {
    return "Server=$Instance;Database=$Database;Integrated Security=True"
}

# Runs one T-SQL batch and returns the first column of the first row. System.Data.SqlClient of .NET Framework:
# no sqlcmd needed, works with SQL Server 2014 through 2022.
function Invoke-Sql([string]$Instance, [string]$Query, [string]$Database = 'master', [int]$Timeout = 900) {
    $conn = New-Object System.Data.SqlClient.SqlConnection (Get-SqlConnectionString $Instance $Database)
    try {
        $conn.Open()
        $cmd = $conn.CreateCommand()
        $cmd.CommandText = $Query
        $cmd.CommandTimeout = $Timeout
        return $cmd.ExecuteScalar()
    } finally { $conn.Dispose() }
}

function Invoke-SqlTable([string]$Instance, [string]$Query, [string]$Database = 'master') {
    $conn = New-Object System.Data.SqlClient.SqlConnection (Get-SqlConnectionString $Instance $Database)
    try {
        $cmd = $conn.CreateCommand(); $cmd.CommandText = $Query; $cmd.CommandTimeout = 900
        $t = New-Object System.Data.DataTable
        [void](New-Object System.Data.SqlClient.SqlDataAdapter $cmd).Fill($t)
        return ,$t
    } finally { $conn.Dispose() }
}

function Read-JsonFile([string]$Path) { return [IO.File]::ReadAllText($Path, [Text.Encoding]::UTF8) | ConvertFrom-Json }
function Write-JsonFile([string]$Path, $Object) {
    [IO.File]::WriteAllText($Path, ($Object | ConvertTo-Json -Depth 6), (New-Object Text.UTF8Encoding $false))
}

function Read-XflowSettings {
    if (-not (Test-Path $Xflow.Settings)) { throw "Settings not found: $($Xflow.Settings). Run cai-dat.ps1 first." }
    return Read-JsonFile $Xflow.Settings
}
function Get-XflowSqlInstance {
    $s = Read-XflowSettings
    return ([Data.SqlClient.SqlConnectionStringBuilder]$s.ConnectionStrings.Default).DataSource
}

# GET a URL of the site through the health host-header binding. Returns the status code, 0 when unreachable.
function Get-XflowStatus([string]$Path) {
    try {
        $req = [Net.HttpWebRequest]::Create("http://127.0.0.1$Path")
        $req.Host = $Xflow.HealthHost
        $req.AllowAutoRedirect = $false
        $req.Timeout = 30000
        $res = $req.GetResponse()
        $code = [int]$res.StatusCode
        $res.Close()
        return $code
    } catch [Net.WebException] {
        if ($_.Exception.Response) { return [int]$_.Exception.Response.StatusCode }
        return 0
    }
}
# Healthy = the app answers /api/health AND reads the database (bootstrap endpoint).
function Test-XflowHealth([int]$Tries = 30) {
    for ($i = 0; $i -lt $Tries; $i++) {
        if ((Get-XflowStatus '/api/health') -eq 200 -and (Get-XflowStatus '/api/public/bootstrap?lang=vi') -eq 200) { return $true }
        Start-Sleep -Seconds 5
    }
    return $false
}

function Stop-XflowPool {
    if (-not (Test-Path "IIS:\AppPools\$($Xflow.AppPool)")) { return }
    if ((Get-WebAppPoolState -Name $Xflow.AppPool).Value -ne 'Stopped') {
        Stop-WebAppPool -Name $Xflow.AppPool
        for ($i = 0; $i -lt 30 -and (Get-WebAppPoolState -Name $Xflow.AppPool).Value -ne 'Stopped'; $i++) { Start-Sleep 1 }
    }
    Start-Sleep 2   # let w3wp release the DLLs
}
function Start-XflowPool {
    if ((Get-WebAppPoolState -Name $Xflow.AppPool).Value -ne 'Started') { Start-WebAppPool -Name $Xflow.AppPool }
}

function Invoke-Robocopy([string]$From, [string]$To, [string[]]$Extra = @()) {
    $a = @($From, $To, '/MIR', '/R:3', '/W:2', '/NFL', '/NDL', '/NJH', '/NJS', '/NP') + $Extra
    & robocopy.exe @a | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "copy $From -> $To failed (robocopy $LASTEXITCODE)" }
}

# Full database backup + zip of uploaded files/keys into C:\xflow\backups. Returns the stamp (yyyy-MM-dd_HHmmss).
# Never overwrites an existing backup (restore.ps1 backs up the current data right before restoring another backup).
function Backup-Xflow([string]$Instance, [int]$KeepDays = 14) {
    do {
        $stamp = Get-Date -Format 'yyyy-MM-dd_HHmmss'
        $bak = Join-Path $Xflow.Backups "xflow_$stamp.bak"
        $taken = (Test-Path $bak) -or (Test-Path (Join-Path $Xflow.Backups "appdata_$stamp.zip"))
        if ($taken) { Start-Sleep -Seconds 1 }
    } while ($taken)
    # CHECKSUM verifies every page. No COMPRESSION: SQL Server Express does not support it.
    Invoke-Sql $Instance ("BACKUP DATABASE [{0}] TO DISK = N'{1}' WITH INIT, CHECKSUM;" -f $Xflow.Database, $bak.Replace("'", "''")) | Out-Null
    if (Test-Path $Xflow.Data) {
        $tmp = Join-Path $env:TEMP "xflow-appdata-$stamp"
        & robocopy.exe $Xflow.Data $tmp /E /R:1 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
        if (Get-ChildItem $tmp -Recurse -File -ErrorAction SilentlyContinue) {
            Compress-Archive -Path "$tmp\*" -DestinationPath (Join-Path $Xflow.Backups "appdata_$stamp.zip") -Force
        }
        Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
    }
    Get-ChildItem $Xflow.Backups -File | Where-Object { $_.Name -match '^(xflow_.*\.bak|appdata_.*\.zip)$' -and $_.LastWriteTime -lt (Get-Date).AddDays(-$KeepDays) } | Remove-Item -Force
    return $stamp
}
