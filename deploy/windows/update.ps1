<#
.SYNOPSIS
  Cập nhật website xFlow AI lên bản mới, giữ nguyên cấu hình (appsettings.Production.json), database và dữ liệu tải lên.
    powershell -ExecutionPolicy Bypass -File C:\xflow\scripts\update.ps1 -Package C:\Users\Administrator\Downloads\xflow-website-windows-YYYYMMDD.zip
  Sao lưu trước khi cập nhật. Migration database và nội dung mới chạy tự động khi website khởi động.
#>
param([Parameter(Mandatory = $true)][string]$Package)
. (Join-Path $PSScriptRoot 'common.ps1')
Assert-Admin
Import-Module WebAdministration
if (-not (Test-Path $Package)) { throw "Không thấy file $Package" }

Write-Step 'Sao lưu trước khi cập nhật'
& (Join-Path $PSScriptRoot 'backup.ps1')

Write-Step 'Giải nén bản mới'
$tmp = Join-Path $Xflow.Setup ('update-' + (Get-Date -Format 'yyyyMMddHHmmss'))
Expand-Archive $Package -DestinationPath $tmp -Force
$src = Get-ChildItem $tmp -Recurse -Filter 'XFlow.Api.dll' | Select-Object -First 1
if (-not $src) { throw 'Gói không hợp lệ: không có XFlow.Api.dll.' }
$newApp = $src.Directory.FullName
$newRoot = Split-Path $newApp -Parent

Write-Step 'Dừng website và chép file mới'
Stop-WebAppPool $Xflow.AppPool -ErrorAction SilentlyContinue
Start-Sleep -Seconds 5
& robocopy.exe $newApp $Xflow.App /MIR /XF appsettings.Production.json /XD logs /R:3 /W:2 /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { Start-WebAppPool $Xflow.AppPool; throw "Chép file lỗi (robocopy $LASTEXITCODE)." }
Get-ChildItem $newRoot -Filter '*.ps1' | Copy-Item -Destination $Xflow.Scripts -Force
Get-ChildItem $newRoot -Filter '*.md' | Copy-Item -Destination $Xflow.Root -Force

Write-Step 'Khởi động lại'
Start-WebAppPool $Xflow.AppPool
Remove-Item $tmp -Recurse -Force
if (Test-XflowHealth 60) { Write-Host 'Cập nhật xong.' -ForegroundColor Green }
else { Write-Warn 'Website chưa phản hồi. Xem Event Viewer > Application. Có thể chạy lại update.ps1 với gói cũ, hoặc restore.ps1.' ; exit 1 }
