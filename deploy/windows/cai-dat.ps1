# xFlow AI website - installs or updates a READY-BUILT package on Windows Server 2016+ (IIS 10)
# with SQL Server 2014 (SP3 recommended) or newer: 2016, 2017, 2019, 2022, Express or Standard.
# No Node.js, .NET SDK or Git is needed on the server.
#
# Run from the unzipped package, in PowerShell opened with "Run as administrator":
#     powershell -ExecutionPolicy Bypass -File .\cai-dat.ps1
# Safe to run again. Running it with a newer package updates the website: it backs up the database first, keeps
# the previous version in C:\xflow\app-previous and puts it back automatically if the new one does not start.
# Creates ONLY objects named xflow / XFlowWebsite (IIS site + app pool, SQL database + Windows logins, scheduled task,
# firewall rules). Other IIS sites (e.g. an ERP on the same server) and other databases are not touched.
# Read DOC-TRUOC.txt first. ASCII only on purpose (Windows PowerShell 5.1 reads BOM-less files as ANSI).
[CmdletBinding()]
param(
    [string]$Domain = 'xflow.vn',
    [switch]$NoWww,
    [string]$SqlInstance,          # '.' = default instance (MSSQLSERVER), '.\NAME' = named instance. Default: the only local instance.
    [string]$AdminEmail,           # first website administrator (asked when missing, first install only)
    [string]$AdminPassword,
    [string]$LetsEncryptEmail,     # e-mail for certificate expiry notices (asked when missing)
    [switch]$SkipSsl,              # DNS does not point to this server yet: install on http, run again later for https
    [switch]$NoBackupTask
)
$pkg = $PSScriptRoot
. (Join-Path $pkg 'tools\common.ps1')
Assert-Admin
Start-XflowLog 'cai-dat'
$version = (Get-Content (Join-Path $pkg 'version.txt') -TotalCount 1).Trim()
$hosts = @($Domain); if (-not $NoWww) { $hosts += "www.$Domain" }
$pool = "IIS AppPool\$($Xflow.AppPool)"
$admins = '*S-1-5-32-544'; $system = '*S-1-5-18'   # SIDs: works on localized Windows too
$db = $Xflow.Database

try {
    if (-not (Test-Path (Join-Path $pkg 'app\XFlow.Api.dll'))) { throw "app\XFlow.Api.dll not found in $pkg. Run the script from the unzipped package folder." }
    $os = Get-CimInstance Win32_OperatingSystem
    Write-Log "package $version, $($os.Caption) build $($os.BuildNumber), RAM $([math]::Round($os.TotalVisibleMemorySize / 1MB, 1)) GB, PowerShell $($PSVersionTable.PSVersion)"
    if ([int]$os.BuildNumber -lt 14393) { throw 'Windows Server 2016 (build 14393) or newer is required.' }

    # ------------------------------------------------------------ 1. SQL Server (checked first: nothing is changed if it is not usable)
    Write-Step 'SQL Server'
    if (-not $SqlInstance) {
        $found = @(Get-SqlInstances)
        if ($found.Count -eq 0) { throw 'No SQL Server instance on this machine. Install SQL Server (2014 SP3 or newer, Express is enough) and run again (DOC-TRUOC.txt, step 1).' }
        if ($found.Count -gt 1) { throw ('Several SQL Server instances: ' + ($found -join ', ') + '. Choose one with -SqlInstance, e.g. -SqlInstance "' + $found[0] + '".') }
        $SqlInstance = $found[0]
    }
    try { [void](Invoke-Sql $SqlInstance 'SELECT 1') } catch {
        throw "Cannot connect to SQL Server '$SqlInstance' as $([Environment]::UserDomainName)\$([Environment]::UserName): $($_.Exception.Message)"
    }
    $sqlVer = [string](Invoke-Sql $SqlInstance "SELECT CAST(SERVERPROPERTY('ProductVersion') AS nvarchar(50))")
    $sqlInfo = [string](Invoke-Sql $SqlInstance "SELECT CAST(SERVERPROPERTY('Edition') AS nvarchar(100)) + N', ' + CAST(SERVERPROPERTY('ProductLevel') AS nvarchar(20))")
    Write-Log "SQL Server $sqlVer ($sqlInfo) on $SqlInstance"
    $v = [version]$sqlVer
    if ($v.Major -lt 12) { throw 'SQL Server 2014 or newer is required.' }
    if ($v.Major -eq 12 -and $v -lt [version]'12.0.6024.0') {
        Write-Warn 'SQL Server 2014 is older than Service Pack 3: install SP3 (TLS 1.2 support and the last security fixes) when possible.'
    }
    if ([int](Invoke-Sql $SqlInstance "SELECT IS_SRVROLEMEMBER('sysadmin')") -ne 1) {
        throw "The current Windows user is not sysadmin on $SqlInstance. Run as a Windows account that is SQL administrator (DOC-TRUOC.txt, step 1)."
    }
    $sqlSvc = Get-SqlServiceAccount $SqlInstance
    $dbExists = [int](Invoke-Sql $SqlInstance "SELECT CASE WHEN DB_ID(N'$db') IS NULL THEN 0 ELSE 1 END") -eq 1

    # ------------------------------------------------------------ 2. IIS + ASP.NET Core 8 Hosting Bundle
    Write-Step 'IIS'
    Import-Module ServerManager
    $r = Install-WindowsFeature -Name Web-Server, Web-WebServer, Web-Common-Http, Web-Static-Content, Web-Default-Doc, Web-Http-Errors,
        Web-Http-Logging, Web-Request-Monitor, Web-Filtering, Web-Stat-Compression, Web-AppInit, Web-Mgmt-Console, Web-Scripting-Tools
    Write-Log "IIS roles: $($r.ExitCode)"
    if ($r.RestartNeeded -eq 'Yes') { Write-Warn 'Windows asks for a restart after enabling IIS. Restart the server, then run this script again.' }
    Import-Module WebAdministration

    Write-Step 'ASP.NET Core 8 Hosting Bundle'
    New-Item -ItemType Directory -Force -Path $Xflow.Setup | Out-Null
    $ancm = Test-Path "$env:ProgramFiles\IIS\Asp.Net Core Module\V2\aspnetcorev2.dll"
    $rt8 = Test-Path "$env:ProgramFiles\dotnet\shared\Microsoft.AspNetCore.App\8.*"
    if ($ancm -and $rt8) { Write-Log 'already installed' } else {
        # Offline servers: put dotnet-hosting-8.x.x-win.exe in the package's prereqs folder.
        $exe = Get-ChildItem (Join-Path $pkg 'prereqs') -Filter 'dotnet-hosting-8*.exe' -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName
        if (-not $exe) {
            $url = 'https://aka.ms/dotnetcore-8-0-windowshosting'
            try {
                $meta = Invoke-RestMethod 'https://builds.dotnet.microsoft.com/dotnet/release-metadata/8.0/releases.json' -UseBasicParsing
                $url = ($meta.releases[0].'aspnetcore-runtime'.files | Where-Object { $_.name -eq 'dotnet-hosting-win.exe' }).url
            } catch { Write-Warn 'could not read the .NET release list, using the default link' }
            $exe = Join-Path $Xflow.Setup 'dotnet-hosting-8-win.exe'
            Write-Log "downloading $url"
            try { Invoke-WebRequest $url -OutFile $exe -UseBasicParsing } catch {
                throw "Download failed ($($_.Exception.Message)). Download 'ASP.NET Core 8.0 Runtime - Windows Hosting Bundle' on another machine, copy it to the prereqs folder of this package and run again."
            }
        }
        $p = Start-Process $exe -ArgumentList '/install', '/quiet', '/norestart' -Wait -PassThru
        if ($p.ExitCode -notin 0, 3010) { throw "Hosting Bundle setup failed (exit $($p.ExitCode))." }
        & net.exe stop was /y | Out-Null; & net.exe start w3svc | Out-Null
        Write-Log 'Hosting Bundle installed, IIS restarted'
    }

    # ------------------------------------------------------------ 3. Folders and permissions
    Write-Step "Folders in $($Xflow.Root)"
    foreach ($d in $Xflow.Root, $Xflow.App, $Xflow.Data, $Xflow.Secrets, $Xflow.Backups, $Xflow.Tools, $Xflow.Logs, $Xflow.Setup) {
        New-Item -ItemType Directory -Force -Path $d | Out-Null
    }
    foreach ($d in 'media', 'private', 'keys') { New-Item -ItemType Directory -Force -Path (Join-Path $Xflow.Data $d) | Out-Null }
    New-Item -ItemType Directory -Force -Path (Join-Path $Xflow.App 'logs') | Out-Null
    if (-not (Test-Path "IIS:\AppPools\$($Xflow.AppPool)")) { New-WebAppPool -Name $Xflow.AppPool | Out-Null; Write-Log "app pool $($Xflow.AppPool) created" }
    & icacls.exe $Xflow.Secrets /inheritance:r /grant:r "${admins}:(OI)(CI)F" "${system}:(OI)(CI)F" /Q | Out-Null
    & icacls.exe $Xflow.App /inheritance:r /grant:r "${admins}:(OI)(CI)F" "${system}:(OI)(CI)F" "${pool}:(OI)(CI)RX" /Q | Out-Null
    & icacls.exe (Join-Path $Xflow.App 'logs') /grant "${pool}:(OI)(CI)M" /Q | Out-Null
    & icacls.exe $Xflow.Data /inheritance:r /grant:r "${admins}:(OI)(CI)F" "${system}:(OI)(CI)F" "${pool}:(OI)(CI)M" /Q | Out-Null
    & icacls.exe $Xflow.Backups /inheritance:r /grant:r "${admins}:(OI)(CI)F" "${system}:(OI)(CI)F" "${sqlSvc}:(OI)(CI)M" /Q | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "could not set permissions for $sqlSvc on $($Xflow.Backups)" }
    Copy-Item (Join-Path $pkg 'tools\*') $Xflow.Tools -Force
    Copy-Item (Join-Path $pkg 'DOC-TRUOC.txt') $Xflow.Root -Force

    # ------------------------------------------------------------ 4. Database + Windows logins (no SQL passwords)
    $installed = Test-Path (Join-Path $Xflow.App 'XFlow.Api.dll')
    if ($dbExists -and $installed) {
        Write-Step 'Backup before updating'
        $stamp = Backup-Xflow $SqlInstance
        Write-Log "backup $stamp written to $($Xflow.Backups)"
    }
    Write-Step "Database $db"
    Invoke-Sql $SqlInstance "IF DB_ID(N'$db') IS NULL CREATE DATABASE [$db];" | Out-Null
    Invoke-Sql $SqlInstance @"
IF SUSER_ID(N'$pool') IS NULL CREATE LOGIN [$pool] FROM WINDOWS;
IF SUSER_ID(N'NT AUTHORITY\SYSTEM') IS NULL CREATE LOGIN [NT AUTHORITY\SYSTEM] FROM WINDOWS;
"@ | Out-Null
    # Users are found by SID, so a database restored from another server keeps working.
    Invoke-Sql $SqlInstance @"
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE sid = SUSER_SID(N'$pool'))
  CREATE USER [$pool] FOR LOGIN [$pool];
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE sid = SUSER_SID(N'NT AUTHORITY\SYSTEM'))
  CREATE USER [xflow-scheduled-tasks] FOR LOGIN [NT AUTHORITY\SYSTEM];
DECLARE @u sysname = (SELECT name FROM sys.database_principals WHERE sid = SUSER_SID(N'$pool'));
IF @u <> N'dbo' EXEC sp_addrolemember N'db_owner', @u;
SET @u = (SELECT name FROM sys.database_principals WHERE sid = SUSER_SID(N'NT AUTHORITY\SYSTEM'));
IF @u <> N'dbo' EXEC sp_addrolemember N'db_backupoperator', @u;
"@ $db | Out-Null
    Write-Log ("database ready, compatibility level {0}" -f (Invoke-Sql $SqlInstance "SELECT compatibility_level FROM sys.databases WHERE name = N'$db'"))

    # ------------------------------------------------------------ 5. Settings (secret, outside the package; created on the first run only)
    $oldSettings = Join-Path $Xflow.App 'appsettings.Production.json'   # earlier kits kept it in app\
    if (-not (Test-Path $Xflow.Settings) -and (Test-Path $oldSettings)) {
        Copy-Item $oldSettings $Xflow.Settings; Write-Log "settings moved to $($Xflow.Settings)"
    }
    if (-not (Test-Path $Xflow.Settings)) {
        Write-Step 'Settings: first website administrator'
        if (-not $AdminEmail) { $AdminEmail = Read-Host 'E-mail of the first website administrator (sign-in at /admin)' }
        if ($AdminEmail -notmatch '^[^@\s]+@[^@\s]+\.[^@\s]+$') { throw 'administrator e-mail is not valid' }
        if (-not $AdminPassword) {
            $s1 = Read-Host 'Password (10+ characters, upper case, lower case and a digit)' -AsSecureString
            $s2 = Read-Host 'Password again' -AsSecureString
            $toText = { param($s) [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)) }
            $AdminPassword = & $toText $s1
            if ($AdminPassword -cne (& $toText $s2)) { throw 'the two passwords are different' }
        }
        if ($AdminPassword.Length -lt 10 -or $AdminPassword -cnotmatch '[A-Z]' -or $AdminPassword -cnotmatch '[a-z]' -or $AdminPassword -notmatch '[0-9]') {
            throw 'administrator password needs 10+ characters with upper case, lower case and a digit'
        }
        $settings = [ordered]@{
            ConnectionStrings = [ordered]@{ Default = "Server=$SqlInstance;Database=$db;Integrated Security=True;Encrypt=True;TrustServerCertificate=True" }
            Site    = [ordered]@{ BaseUrl = "http://$Domain"; AllowIndexing = $true; CanonicalRedirect = $false }
            Admin   = [ordered]@{ Email = $AdminEmail.Trim(); Password = $AdminPassword }
            Smtp    = [ordered]@{ Host = ''; Port = 587; User = ''; Password = ''; Security = 'StartTls'; FromEmail = "no-reply@$Domain"; FromName = 'xFlow AI' }
            Storage = [ordered]@{ MediaRoot = "$($Xflow.Data)\media"; PrivateRoot = "$($Xflow.Data)\private"; KeysRoot = "$($Xflow.Data)\keys" }
        }
        Write-JsonFile $Xflow.Settings $settings
        Write-Log "settings created in $($Xflow.Settings) (e-mail notifications off until SMTP is filled in)"
    }
    $cs = (Read-XflowSettings).ConnectionStrings.Default
    if (([Data.SqlClient.SqlConnectionStringBuilder]$cs).DataSource -ne $SqlInstance) {
        Write-Warn "settings use SQL Server '$(([Data.SqlClient.SqlConnectionStringBuilder]$cs).DataSource)', not '$SqlInstance': edit ConnectionStrings.Default in $($Xflow.Settings) to change it"
    }

    # ------------------------------------------------------------ 6. App pool + IIS site
    Write-Step "IIS site '$($Xflow.Site)'"
    $ap = "IIS:\AppPools\$($Xflow.AppPool)"
    Set-ItemProperty $ap -Name managedRuntimeVersion -Value ''
    Set-ItemProperty $ap -Name startMode -Value 'AlwaysRunning'          # e-mail outbox runs in the background
    Set-ItemProperty $ap -Name processModel.idleTimeout -Value ([TimeSpan]::Zero)
    Set-ItemProperty $ap -Name recycling.periodicRestart.time -Value ([TimeSpan]::Zero)
    Clear-ItemProperty $ap -Name recycling.periodicRestart.schedule -ErrorAction SilentlyContinue
    Set-ItemProperty $ap -Name recycling.periodicRestart.schedule -Value @{ value = '03:30:00' }
    if (-not (Test-Path "IIS:\Sites\$($Xflow.Site)")) {
        New-Website -Name $Xflow.Site -PhysicalPath $Xflow.App -ApplicationPool $Xflow.AppPool -HostHeader $hosts[0] -Port 80 | Out-Null
        Write-Log "site $($Xflow.Site) created"
    }
    Set-ItemProperty "IIS:\Sites\$($Xflow.Site)" -Name physicalPath -Value $Xflow.App
    Set-ItemProperty "IIS:\Sites\$($Xflow.Site)" -Name applicationDefaults.preloadEnabled -Value $true
    foreach ($h in $hosts + $Xflow.HealthHost) {
        $other = Get-WebBinding -Protocol http -Port 80 -HostHeader $h | Where-Object { $_.ItemXPath -notmatch "@name='$($Xflow.Site)'" }
        if ($other) { throw "http binding for $h already belongs to another IIS site ($($other.ItemXPath)). Remove it there first." }
        if (-not (Get-WebBinding -Name $Xflow.Site -Protocol http -HostHeader $h -Port 80)) { New-WebBinding -Name $Xflow.Site -Protocol http -HostHeader $h -Port 80 }
    }

    # ------------------------------------------------------------ 7. Copy the new version, start, check, roll back on failure
    Write-Step "Website $version"
    Stop-XflowPool
    if ($installed) {
        Invoke-Robocopy $Xflow.App $Xflow.AppPrev @('/XF', 'appsettings.Production.json', '/XD', 'logs')
        & icacls.exe $Xflow.AppPrev /inheritance:r /grant:r "${admins}:(OI)(CI)F" "${system}:(OI)(CI)F" /Q | Out-Null
    }
    Invoke-Robocopy (Join-Path $pkg 'app') $Xflow.App @('/XF', 'appsettings.Production.json', '/XD', 'logs')
    Copy-Item $Xflow.Settings (Join-Path $Xflow.App 'appsettings.Production.json') -Force
    Start-XflowPool
    Start-Website $Xflow.Site -ErrorAction SilentlyContinue
    Write-Log 'starting (first start creates the tables and loads the content: 1-3 minutes)'
    if (-not (Test-XflowHealth 60)) {
        $hint = 'See C:\xflow\logs and Event Viewer > Windows Logs > Application (source "IIS AspNetCore Module V2"). ' +
            'SQL Server 2014 without SP3 may refuse the encrypted connection: install SP3.'
        if ($installed -and (Test-Path (Join-Path $Xflow.AppPrev 'XFlow.Api.dll'))) {
            Stop-XflowPool
            Invoke-Robocopy $Xflow.AppPrev $Xflow.App @('/XF', 'appsettings.Production.json', '/XD', 'logs')
            Start-XflowPool
            throw "The new version did not start; the previous version was put back (database backup: C:\xflow\backups). $hint"
        }
        throw "The website did not start. $hint"
    }
    Set-Content -Path (Join-Path $Xflow.Root 'version.txt') -Value $version -Encoding ASCII
    Write-Log "website $version is running" 'Green'

    # The administrator exists now: remove its password from disk.
    $s = Read-XflowSettings
    if ($s.Admin.Password -and [int](Invoke-Sql $SqlInstance 'SELECT COUNT(*) FROM Users' $db) -gt 0) {
        $s.Admin.Password = ''
        Write-JsonFile $Xflow.Settings $s
        Copy-Item $Xflow.Settings (Join-Path $Xflow.App 'appsettings.Production.json') -Force
        Write-Log 'administrator account created; its password was removed from the settings file'
    }

    # ------------------------------------------------------------ 8. Firewall
    foreach ($rule in @(@{ n = 'xFlow HTTP'; p = 80 }, @{ n = 'xFlow HTTPS'; p = 443 })) {
        if (-not (Get-NetFirewallRule -DisplayName $rule.n -ErrorAction SilentlyContinue)) {
            New-NetFirewallRule -DisplayName $rule.n -Direction Inbound -Protocol TCP -LocalPort $rule.p -Action Allow | Out-Null
        }
    }

    # ------------------------------------------------------------ 9. HTTPS (Let's Encrypt via win-acme, renews itself)
    $https = @($hosts | Where-Object { Get-WebBinding -Name $Xflow.Site -Protocol https -HostHeader $_ }).Count -eq $hosts.Count
    if (-not $https -and -not $SkipSsl) {
        Write-Step "HTTPS certificate for $($hosts -join ', ')"
        try {
            if (-not $LetsEncryptEmail) { $LetsEncryptEmail = Read-Host "E-mail for certificate notices (Let's Encrypt)" }
            $wacs = Join-Path $Xflow.Root 'win-acme\wacs.exe'
            if (-not (Test-Path $wacs)) {
                $zip = Get-ChildItem (Join-Path $pkg 'prereqs') -Filter 'win-acme*x64*.zip' -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName
                if (-not $zip) {
                    $rel = Invoke-RestMethod 'https://api.github.com/repos/win-acme/win-acme/releases/latest' -UseBasicParsing -Headers @{ 'User-Agent' = 'xflow-installer' }
                    $asset = $rel.assets | Where-Object { $_.name -match 'x64\.trimmed\.zip$' } | Select-Object -First 1
                    if (-not $asset) { $asset = $rel.assets | Where-Object { $_.name -match 'x64.*\.zip$' } | Select-Object -First 1 }
                    if (-not $asset) { throw 'win-acme x64 not found on GitHub' }
                    $zip = Join-Path $Xflow.Setup $asset.name
                    Invoke-WebRequest $asset.browser_download_url -OutFile $zip -UseBasicParsing
                }
                Expand-Archive $zip -DestinationPath (Split-Path $wacs) -Force
            }
            & $wacs --source iis --siteid (Get-Website -Name $Xflow.Site).id --host ($hosts -join ',') --installation iis --emailaddress $LetsEncryptEmail --accepttos
            if ($LASTEXITCODE -ne 0) { throw "win-acme exit code $LASTEXITCODE" }
            $https = $true
            Write-Log 'certificate installed; win-acme renews it with its own scheduled task'
        } catch {
            Write-Warn "HTTPS not installed: $($_.Exception.Message)"
            Write-Warn "Check that DNS of $($hosts -join ', ') points to this server and port 80 is open, then run cai-dat.ps1 again."
        }
    }
    # http -> https and www -> apex redirects (done by the app, no URL Rewrite module) only once HTTPS works
    $s = Read-XflowSettings
    $base = if ($https) { "https://$Domain" } else { "http://$Domain" }
    $redirect = $false; if ($s.Site.PSObject.Properties['CanonicalRedirect']) { $redirect = [bool]$s.Site.CanonicalRedirect }
    if ($s.Site.BaseUrl -ne $base -or $redirect -ne $https) {
        $s.Site.BaseUrl = $base
        if ($s.Site.PSObject.Properties['CanonicalRedirect']) { $s.Site.CanonicalRedirect = $https } else { $s.Site | Add-Member CanonicalRedirect $https }
        Write-JsonFile $Xflow.Settings $s
        Copy-Item $Xflow.Settings (Join-Path $Xflow.App 'appsettings.Production.json') -Force
        Restart-WebAppPool $Xflow.AppPool
        if (-not (Test-XflowHealth 30)) { throw 'website did not restart after changing Site.BaseUrl' }
        Write-Log "site address set to $base"
    }

    # ------------------------------------------------------------ 10. Daily backup 02:00 (SQL Express has no SQL Agent)
    if (-not $NoBackupTask) {
        $arg = '-NoProfile -ExecutionPolicy Bypass -File "{0}"' -f (Join-Path $Xflow.Tools 'backup.ps1')
        $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $arg -WorkingDirectory $Xflow.Tools
        $principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
        $taskSettings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 1) -MultipleInstances IgnoreNew
        Register-ScheduledTask -TaskName 'xFlow backup' -Action $action -Trigger (New-ScheduledTaskTrigger -Daily -At 2am) `
            -Principal $principal -Settings $taskSettings -Force | Out-Null
        Write-Log "scheduled task 'xFlow backup' daily at 02:00, kept 14 days in $($Xflow.Backups)"
    }

    Write-Log "DONE. Website: $base   Admin: $base/admin" 'Green'
    if (-not $https) { Write-Warn "No HTTPS yet: point DNS of $($hosts -join ', ') to this server, then run cai-dat.ps1 again." }
    if (-not (Read-XflowSettings).Smtp.Host) { Write-Warn "E-mail notifications are off: fill in Smtp in $($Xflow.Settings), then run cai-dat.ps1 again." }
} catch {
    Write-Log "FAILED: $($_.Exception.Message)" 'Red'
    exit 1
}
