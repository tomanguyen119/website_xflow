# Backup of the xFlow AI website: database (xflow_<stamp>.bak) + uploaded files and keys (appdata_<stamp>.zip)
# in C:\xflow\backups, kept 14 days. Run daily at 02:00 by the scheduled task "xFlow backup" (as SYSTEM).
# Run by hand:  powershell -ExecutionPolicy Bypass -File C:\xflow\tools\backup.ps1
param([int]$KeepDays = 14)
. (Join-Path $PSScriptRoot 'common.ps1')
Start-XflowLog 'backup'
try {
    $stamp = Backup-Xflow (Get-XflowSqlInstance) $KeepDays
    $bak = Get-Item (Join-Path $Xflow.Backups "xflow_$stamp.bak")
    Write-Log ("backup written: {0} ({1} MB)" -f $bak.FullName, [math]::Round($bak.Length / 1MB, 1))
} catch {
    Write-Log "FAILED: $($_.Exception.Message)"
    exit 1
}
