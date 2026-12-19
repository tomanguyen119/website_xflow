<#
.SYNOPSIS
  Sao lưu website xFlow AI: database (xflow_<stamp>.bak) + dữ liệu tải lên/khóa (appdata_<stamp>.zip) vào C:\xflow\backups.
  Giữ 14 ngày. Scheduled Task "xFlow backup" chạy lúc 02:00 hằng ngày. Chạy tay: powershell -ExecutionPolicy Bypass -File C:\xflow\scripts\backup.ps1
#>
param([int]$KeepDays = 14)
. (Join-Path $PSScriptRoot 'common.ps1')

$log = Join-Path $Xflow.Backups 'backup.log'
try {
    $settings = Read-XflowSettings
    $instance = ([Data.SqlClient.SqlConnectionStringBuilder]$settings.ConnectionStrings.Default).DataSource
    $stamp = Get-Date -Format 'yyyy-MM-dd_HHmm'
    $bak = Join-Path $Xflow.Backups "xflow_$stamp.bak"
    Invoke-Sql $instance "BACKUP DATABASE [$($Xflow.Database)] TO DISK = N'$bak' WITH INIT, CHECKSUM" | Out-Null

    $zip = Join-Path $Xflow.Backups "appdata_$stamp.zip"
    $tmp = Join-Path $env:TEMP "xflow-appdata-$stamp"
    # copy first so files in use (logs, keys) do not break the archive
    & robocopy.exe $Xflow.Data $tmp /E /R:1 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
    if (Get-ChildItem $tmp -Recurse -File -ErrorAction SilentlyContinue) { Compress-Archive -Path "$tmp\*" -DestinationPath $zip -Force }
    Remove-Item $tmp -Recurse -Force

    Get-ChildItem $Xflow.Backups -File | Where-Object { $_.Name -match '^(xflow_.*\.bak|appdata_.*\.zip)$' -and $_.LastWriteTime -lt (Get-Date).AddDays(-$KeepDays) } | Remove-Item -Force
    "$(Get-Date -Format s) OK xflow_$stamp.bak" | Add-Content $log
    Write-Host "Đã sao lưu: $bak, $zip"
} catch {
    "$(Get-Date -Format s) ERROR $($_.Exception.Message)" | Add-Content $log
    throw
}
