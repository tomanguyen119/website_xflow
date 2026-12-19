<#
.SYNOPSIS
  Cài website xFlow AI lên Windows Server 2016/2019/2022 (IIS + SQL Server Express + .NET 8).

.DESCRIPTION
  Chạy trong PowerShell "Run as administrator", từ thư mục đã giải nén gói xflow-website-windows-*.zip:
      powershell -ExecutionPolicy Bypass -File .\install.ps1 -AdminEmail admin@xflow.vn -LetsEncryptEmail it@xflow.vn

  Script làm (chạy lại được nhiều lần, cấu hình và dữ liệu đã có được giữ nguyên):
    1. Bật IIS (+ Application Initialization), cài ASP.NET Core 8 Hosting Bundle
    2. Cài SQL Server 2019 Express nếu máy chưa có SQL Server
    3. Copy website vào C:\xflow\app, dữ liệu ở C:\xflow\data, sao lưu ở C:\xflow\backups
    4. Tạo database XFlowWebsite, đăng nhập SQL bằng tài khoản App Pool (Windows auth, không cần mật khẩu)
    5. Tạo App Pool + Site "xflow" với binding xflow.vn, www.xflow.vn
    6. Xin chứng chỉ SSL Let's Encrypt bằng win-acme (tự gia hạn)
    7. Lịch sao lưu hằng ngày 02:00, mở tường lửa 80/443
#>
[CmdletBinding()]
param(
    [string]$Domain = 'xflow.vn',
    [switch]$NoWww,
    [string]$AdminEmail,
    [string]$LetsEncryptEmail,
    [string]$SqlInstance,          # mặc định: tự tìm .\SQLEXPRESS hoặc instance mặc định
    [switch]$SkipSql,              # không tự cài SQL Server Express
    [switch]$SkipSsl,              # chưa xin SSL (DNS chưa trỏ về máy chủ)
    [switch]$KeepDefaultWebSite    # không dừng "Default Web Site"
)

. (Join-Path $PSScriptRoot 'common.ps1')
Assert-Admin
$pkg = $PSScriptRoot
if (-not (Test-Path (Join-Path $pkg 'app\XFlow.Api.dll'))) { throw "Không thấy app\XFlow.Api.dll trong $pkg. Hãy chạy script từ thư mục gói đã giải nén." }
if (-not $AdminEmail -and -not (Test-Path $Xflow.Settings)) { $AdminEmail = Read-Host 'Email đăng nhập admin đầu tiên' }
if (-not $SkipSsl -and -not $LetsEncryptEmail) { $LetsEncryptEmail = Read-Host "Email nhận thông báo SSL Let's Encrypt" }
$hosts = @($Domain); if (-not $NoWww) { $hosts += "www.$Domain" }
$os = Get-CimInstance Win32_OperatingSystem
Write-Host "Hệ điều hành: $($os.Caption) ($($os.Version)), RAM $([math]::Round($os.TotalVisibleMemorySize/1MB,1)) GB"
foreach ($d in $Xflow.Root, $Xflow.Data, $Xflow.Backups, $Xflow.Scripts, $Xflow.Setup) { New-Item -ItemType Directory -Force -Path $d | Out-Null }

# ------------------------------------------------------------------ 1. IIS + Hosting Bundle
Write-Step 'Bật IIS'
Install-WindowsFeature -Name Web-Server, Web-Mgmt-Console, Web-AppInit, Web-Http-Logging, Web-Request-Monitor, Web-Filtering, Web-Stat-Compression | Out-Null
Import-Module WebAdministration

Write-Step 'Kiểm tra ASP.NET Core 8 Hosting Bundle'
$ancm = Test-Path "$env:ProgramFiles\IIS\Asp.Net Core Module\V2\aspnetcorev2.dll"
$rt8 = Test-Path "$env:ProgramFiles\dotnet\shared\Microsoft.AspNetCore.App\8.*"
if (-not ($ancm -and $rt8)) {
    $url = 'https://aka.ms/dotnetcore-8-0-windowshosting'
    try {
        $meta = Invoke-RestMethod 'https://builds.dotnet.microsoft.com/dotnet/release-metadata/8.0/releases.json' -UseBasicParsing
        $url = ($meta.releases[0].'aspnetcore-runtime'.files | Where-Object { $_.name -eq 'dotnet-hosting-win.exe' }).url
    } catch { Write-Warn "Không đọc được danh sách phiên bản .NET, dùng link mặc định." }
    $exe = Join-Path $Xflow.Setup 'dotnet-hosting-8-win.exe'
    Write-Host "Tải $url"
    Invoke-WebRequest $url -OutFile $exe -UseBasicParsing
    $p = Start-Process $exe -ArgumentList '/install', '/quiet', '/norestart' -Wait -PassThru
    if ($p.ExitCode -notin 0, 3010) { throw "Cài Hosting Bundle lỗi (exit $($p.ExitCode))." }
    & net stop was /y | Out-Null; & net start w3svc | Out-Null
} else { Write-Host 'Đã có.' }

Write-Step 'Kiểm tra Visual C++ Redistributable (x64)'
$vc = Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64' -ErrorAction SilentlyContinue
if (-not $vc -or $vc.Installed -ne 1) {
    $vcExe = Join-Path $Xflow.Setup 'vc_redist.x64.exe'
    Invoke-WebRequest 'https://aka.ms/vs/17/release/vc_redist.x64.exe' -OutFile $vcExe -UseBasicParsing
    $p = Start-Process $vcExe -ArgumentList '/install', '/quiet', '/norestart' -Wait -PassThru
    if ($p.ExitCode -notin 0, 1638, 3010) { throw "Cài Visual C++ Redistributable lỗi (exit $($p.ExitCode))." }
} else { Write-Host 'Đã có.' }

# ------------------------------------------------------------------ 2. SQL Server
Write-Step 'Kiểm tra SQL Server'
if (-not $SqlInstance) { $SqlInstance = Get-SqlInstance }
if (-not $SqlInstance) {
    if ($SkipSql) { throw 'Máy chưa có SQL Server. Cài SQL Server (Express trở lên) rồi chạy lại, hoặc bỏ -SkipSql để script tự cài.' }
    Write-Host 'Chưa có SQL Server: cài SQL Server 2019 Express (5–15 phút)...'
    $sqlDir = Join-Path $Xflow.Setup 'sql'
    New-Item -ItemType Directory -Force -Path $sqlDir | Out-Null
    $ssei = Join-Path $sqlDir 'SQL2019-SSEI-Expr.exe'
    Invoke-WebRequest 'https://go.microsoft.com/fwlink/?linkid=866658' -OutFile $ssei -UseBasicParsing
    $p = Start-Process $ssei -ArgumentList '/ACTION=Download', "/MEDIAPATH=$sqlDir", '/MEDIATYPE=Core', '/QUIET' -Wait -PassThru
    $media = Get-ChildItem $sqlDir -Filter 'SQLEXPR*.exe' | Select-Object -First 1
    if (-not $media) { throw "Không tải được bộ cài SQL Server Express (exit $($p.ExitCode)). Hãy cài thủ công rồi chạy lại script." }
    $extract = Join-Path $sqlDir 'media'
    Start-Process $media.FullName -ArgumentList '/q', "/x:$extract" -Wait | Out-Null
    $sqlArgs = @('/Q', '/IACCEPTSQLSERVERLICENSETERMS', '/ACTION=Install', '/FEATURES=SQLENGINE', '/INSTANCENAME=SQLEXPRESS',
              '/SQLSYSADMINACCOUNTS="BUILTIN\Administrators"', '/TCPENABLED=0', '/NPENABLED=0', '/UPDATEENABLED=0')
    $p = Start-Process (Join-Path $extract 'setup.exe') -ArgumentList $sqlArgs -Wait -PassThru
    if ($p.ExitCode -notin 0, 3010) { throw "Cài SQL Server lỗi (exit $($p.ExitCode)). Xem log tại C:\Program Files\Microsoft SQL Server\150\Setup Bootstrap\Log." }
    $SqlInstance = '.\SQLEXPRESS'
}
Write-Host "SQL Server: $SqlInstance"
$sqlSvcAccount = Get-SqlServiceAccount $SqlInstance

# ------------------------------------------------------------------ 3. Files
Write-Step "Copy website vào $($Xflow.App)"
$pool = "IIS AppPool\$($Xflow.AppPool)"
if (Test-Path "IIS:\AppPools\$($Xflow.AppPool)") { Stop-WebAppPool $Xflow.AppPool -ErrorAction SilentlyContinue; Start-Sleep 3 }
& robocopy.exe (Join-Path $pkg 'app') $Xflow.App /MIR /XF appsettings.Production.json /XD logs /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Copy lỗi (robocopy $LASTEXITCODE)." }
Copy-Item (Join-Path $pkg '*.ps1') $Xflow.Scripts -Force
Get-ChildItem $pkg -Filter '*.md' | Copy-Item -Destination $Xflow.Root -Force
foreach ($d in 'media', 'private', 'keys') { New-Item -ItemType Directory -Force -Path (Join-Path $Xflow.Data $d) | Out-Null }
New-Item -ItemType Directory -Force -Path (Join-Path $Xflow.App 'logs') | Out-Null

# ------------------------------------------------------------------ 4. IIS app pool + site
Write-Step "Tạo App Pool và Site '$($Xflow.Site)'"
if (-not (Test-Path "IIS:\AppPools\$($Xflow.AppPool)")) { New-WebAppPool -Name $Xflow.AppPool | Out-Null }
$ap = "IIS:\AppPools\$($Xflow.AppPool)"
Set-ItemProperty $ap -Name managedRuntimeVersion -Value ''
Set-ItemProperty $ap -Name startMode -Value 'AlwaysRunning'
Set-ItemProperty $ap -Name processModel.idleTimeout -Value ([TimeSpan]::Zero)
Set-ItemProperty $ap -Name recycling.periodicRestart.time -Value ([TimeSpan]::Zero)
Clear-ItemProperty $ap -Name recycling.periodicRestart.schedule -ErrorAction SilentlyContinue
Set-ItemProperty $ap -Name recycling.periodicRestart.schedule -Value @{ value = '03:30:00' }

if (-not (Test-Path "IIS:\Sites\$($Xflow.Site)")) {
    New-Website -Name $Xflow.Site -PhysicalPath $Xflow.App -ApplicationPool $Xflow.AppPool -HostHeader $hosts[0] -Port 80 | Out-Null
}
Set-ItemProperty "IIS:\Sites\$($Xflow.Site)" -Name physicalPath -Value $Xflow.App
Set-ItemProperty "IIS:\Sites\$($Xflow.Site)" -Name applicationDefaults.preloadEnabled -Value $true
foreach ($h in $hosts) {
    if (-not (Get-WebBinding -Name $Xflow.Site -Protocol http -HostHeader $h -Port 80)) { New-WebBinding -Name $Xflow.Site -Protocol http -HostHeader $h -Port 80 }
}
# Local binding for health checks / scripts (not reachable from outside)
if (-not (Get-WebBinding -Name $Xflow.Site -Protocol http -IPAddress '127.0.0.1' -Port 80)) { New-WebBinding -Name $Xflow.Site -Protocol http -IPAddress '127.0.0.1' -Port 80 }
if (-not $KeepDefaultWebSite -and (Test-Path 'IIS:\Sites\Default Web Site')) { Stop-Website 'Default Web Site' -ErrorAction SilentlyContinue; Set-ItemProperty 'IIS:\Sites\Default Web Site' -Name serverAutoStart -Value $false }

# ------------------------------------------------------------------ 5. Permissions
Write-Step 'Phân quyền thư mục'
Grant-Acl $Xflow.Data $pool 'M'
Grant-Acl (Join-Path $Xflow.App 'logs') $pool 'M'
Grant-Acl $Xflow.App $pool 'RX'
Grant-Acl $Xflow.Backups $sqlSvcAccount 'M'

# ------------------------------------------------------------------ 6. Database + logins
Write-Step "Tạo database $($Xflow.Database) và quyền truy cập"
$db = $Xflow.Database
Invoke-Sql $SqlInstance "IF DB_ID('$db') IS NULL CREATE DATABASE [$db];" | Out-Null
Invoke-Sql $SqlInstance @"
IF SUSER_ID(N'$pool') IS NULL CREATE LOGIN [$pool] FROM WINDOWS;
IF SUSER_ID(N'NT AUTHORITY\SYSTEM') IS NULL CREATE LOGIN [NT AUTHORITY\SYSTEM] FROM WINDOWS;
"@ | Out-Null
Invoke-Sql $SqlInstance @"
IF USER_ID(N'$pool') IS NULL CREATE USER [$pool] FOR LOGIN [$pool];
ALTER ROLE db_owner ADD MEMBER [$pool];
IF USER_ID(N'NT AUTHORITY\SYSTEM') IS NULL CREATE USER [NT AUTHORITY\SYSTEM] FOR LOGIN [NT AUTHORITY\SYSTEM];
ALTER ROLE db_backupoperator ADD MEMBER [NT AUTHORITY\SYSTEM];
"@ $db | Out-Null

# ------------------------------------------------------------------ 7. Configuration
$adminPassword = $null
if (-not (Test-Path $Xflow.Settings)) {
    Write-Step 'Tạo file cấu hình appsettings.Production.json'
    $chars = [char[]]'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create(); $bytes = New-Object byte[] 14; $rng.GetBytes($bytes)
    $adminPassword = (-join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })) + 'Aa1'
    $scheme = if ($SkipSsl) { 'http' } else { 'https' }
    $settings = [ordered]@{
        ConnectionStrings = @{ Default = "Server=$SqlInstance;Database=$db;Integrated Security=True;TrustServerCertificate=True;Encrypt=True" }
        Site     = [ordered]@{ BaseUrl = "${scheme}://$Domain"; AllowIndexing = $true; CanonicalRedirect = (-not $SkipSsl) }
        Admin    = [ordered]@{ Email = $AdminEmail; Password = $adminPassword }
        Smtp     = [ordered]@{ Host = ''; Port = 587; User = ''; Password = ''; Security = 'StartTls'; FromEmail = "no-reply@$Domain"; FromName = 'xFlow AI' }
        Storage  = [ordered]@{ MediaRoot = "$($Xflow.Data)\media"; PrivateRoot = "$($Xflow.Data)\private"; KeysRoot = "$($Xflow.Data)\keys" }
    }
    $settings | ConvertTo-Json -Depth 5 | Set-Content -Path $Xflow.Settings -Encoding UTF8
}
# Secrets file: only Administrators, SYSTEM and the app pool can read it
& icacls.exe $Xflow.Settings /inheritance:r /grant:r 'Administrators:F' 'SYSTEM:F' "${pool}:R" /Q | Out-Null

# ------------------------------------------------------------------ 8. Start + health
Write-Step 'Khởi động website (lần đầu tạo bảng và nạp nội dung, 1–3 phút)'
Start-WebAppPool $Xflow.AppPool -ErrorAction SilentlyContinue
Start-Website $Xflow.Site -ErrorAction SilentlyContinue
if (-not (Test-XflowHealth 60)) {
    Write-Warn 'Website chưa phản hồi /api/health. Xem Event Viewer > Windows Logs > Application (nguồn "IIS AspNetCore Module V2"),'
    Write-Warn "hoặc bật stdoutLogEnabled=""true"" trong $($Xflow.App)\web.config rồi xem $($Xflow.App)\logs."
    throw 'Website không khởi động được.'
}
Write-Host 'Website đang chạy.'

# ------------------------------------------------------------------ 9. Firewall
Write-Step 'Mở tường lửa Windows cho HTTP/HTTPS'
foreach ($r in @(@{n = 'xFlow HTTP'; p = 80 }, @{n = 'xFlow HTTPS'; p = 443 })) {
    if (-not (Get-NetFirewallRule -DisplayName $r.n -ErrorAction SilentlyContinue)) {
        New-NetFirewallRule -DisplayName $r.n -Direction Inbound -Protocol TCP -LocalPort $r.p -Action Allow | Out-Null
    }
}

# ------------------------------------------------------------------ 10. SSL (win-acme)
if (-not $SkipSsl) {
    Write-Step "Xin chứng chỉ SSL Let's Encrypt cho $($hosts -join ', ')"
    try {
    $wacsDir = Join-Path $Xflow.Root 'win-acme'
    $wacs = Join-Path $wacsDir 'wacs.exe'
    if (-not (Test-Path $wacs)) {
        $rel = Invoke-RestMethod 'https://api.github.com/repos/win-acme/win-acme/releases/latest' -UseBasicParsing -Headers @{ 'User-Agent' = 'xflow-installer' }
        $asset = $rel.assets | Where-Object { $_.name -match 'x64\.trimmed\.zip$' } | Select-Object -First 1
        if (-not $asset) { $asset = $rel.assets | Where-Object { $_.name -match 'x64.*\.zip$' } | Select-Object -First 1 }
        if (-not $asset) { throw 'Không tìm thấy bản win-acme x64 trên GitHub.' }
        $zip = Join-Path $Xflow.Setup $asset.name
        Invoke-WebRequest $asset.browser_download_url -OutFile $zip -UseBasicParsing
        Expand-Archive $zip -DestinationPath $wacsDir -Force
    }
    $siteId = (Get-Website -Name $Xflow.Site).id
    & $wacs --source iis --siteid $siteId --host ($hosts -join ',') --installation iis --emailaddress $LetsEncryptEmail --accepttos
    if ($LASTEXITCODE -ne 0) {
        Write-Warn "win-acme báo lỗi. Kiểm tra DNS ($($hosts -join ', ') phải trỏ về IP máy chủ) và cổng 80 đã mở, rồi chạy lại install.ps1."
        Write-Warn "Hoặc chạy tay: $wacs  (chọn N > Create certificate > chọn site '$($Xflow.Site)')"
    } else {
        Write-Host 'Đã cài SSL. win-acme tạo Scheduled Task tự gia hạn chứng chỉ.'
    }
    } catch {
        Write-Warn "Không cài được SSL tự động: $($_.Exception.Message)"
        Write-Warn 'Tải win-acme tại https://www.win-acme.com, giải nén vào C:\xflow\win-acme, chạy wacs.exe và chọn site xflow.'
    }
}

# ------------------------------------------------------------------ 11. Backups
Write-Step 'Lịch sao lưu hằng ngày 02:00'
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$($Xflow.Scripts)\backup.ps1`""
$trigger = New-ScheduledTaskTrigger -Daily -At 2am
$principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
Register-ScheduledTask -TaskName 'xFlow backup' -Action $action -Trigger $trigger -Principal $principal -Force | Out-Null

# ------------------------------------------------------------------ done
$scheme = if ($SkipSsl) { 'http' } else { 'https' }
Write-Step 'Hoàn tất'
Write-Host "Website:  ${scheme}://$Domain"
Write-Host "Quản trị: ${scheme}://$Domain/admin"
if ($adminPassword) {
    Write-Host "Tài khoản admin: $AdminEmail"
    Write-Host "Mật khẩu tạm:    $adminPassword" -ForegroundColor Green
    Write-Warn "Đăng nhập và ĐỔI MẬT KHẨU ngay, rồi xóa giá trị Admin.Password trong $($Xflow.Settings)."
}
Write-Warn "Điền SMTP trong $($Xflow.Settings) rồi chạy: Restart-WebAppPool $($Xflow.AppPool)"
