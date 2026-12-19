<#
.SYNOPSIS
  Khôi phục website xFlow AI từ bản sao lưu của backup.ps1. GHI ĐÈ database và dữ liệu tải lên hiện tại.
    powershell -ExecutionPolicy Bypass -File C:\xflow\scripts\restore.ps1 -Stamp 2026-12-19_0200
  Không truyền -Stamp để xem danh sách bản sao lưu.
#>
param([string]$Stamp)
. (Join-Path $PSScriptRoot 'common.ps1')
Assert-Admin
Import-Module WebAdministration

$bak = Join-Path $Xflow.Backups "xflow_$Stamp.bak"
if (-not $Stamp -or -not (Test-Path $bak)) {
    Write-Host 'Các bản sao lưu hiện có:'
    Get-ChildItem $Xflow.Backups -Filter 'xflow_*.bak' | Sort-Object Name | ForEach-Object { '  ' + ($_.BaseName -replace '^xflow_', '') }
    return
}
if ((Read-Host "Ghi đè dữ liệu hiện tại bằng bản $Stamp? Gõ YES để tiếp tục") -ne 'YES') { return }

$settings = Read-XflowSettings
$instance = ([Data.SqlClient.SqlConnectionStringBuilder]$settings.ConnectionStrings.Default).DataSource
$db = $Xflow.Database

Stop-WebAppPool $Xflow.AppPool -ErrorAction SilentlyContinue
Start-Sleep -Seconds 5
try {
    Invoke-Sql $instance "IF DB_ID('$db') IS NOT NULL ALTER DATABASE [$db] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;" | Out-Null
    Invoke-Sql $instance "RESTORE DATABASE [$db] FROM DISK = N'$bak' WITH REPLACE;" | Out-Null
} finally {
    Invoke-Sql $instance "IF DB_ID('$db') IS NOT NULL ALTER DATABASE [$db] SET MULTI_USER;" | Out-Null
}
$zip = Join-Path $Xflow.Backups "appdata_$Stamp.zip"
if (Test-Path $zip) {
    Get-ChildItem $Xflow.Data | Remove-Item -Recurse -Force
    Expand-Archive $zip -DestinationPath $Xflow.Data -Force
}
Start-WebAppPool $Xflow.AppPool
if (Test-XflowHealth) { Write-Host "Đã khôi phục bản $Stamp." -ForegroundColor Green } else { Write-Warn 'Website chưa phản hồi, xem Event Viewer > Application.' }
