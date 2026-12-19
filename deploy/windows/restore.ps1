# Restores the xFlow AI website from a backup made by backup.ps1. OVERWRITES the current database and uploaded files.
#   powershell -ExecutionPolicy Bypass -File C:\xflow\tools\restore.ps1                         (lists the backups)
#   powershell -ExecutionPolicy Bypass -File C:\xflow\tools\restore.ps1 -Stamp 2026-12-20_020000
# A backup can be restored on the same or a NEWER SQL Server version, never an older one
# (a .bak made on SQL Server 2019/2022 cannot be restored on SQL Server 2014).
param([string]$Stamp)
. (Join-Path $PSScriptRoot 'common.ps1')
Assert-Admin
Import-Module WebAdministration
Start-XflowLog 'restore'

$bak = Join-Path $Xflow.Backups "xflow_$Stamp.bak"
if (-not $Stamp -or -not (Test-Path $bak)) {
    Write-Host 'Backups in C:\xflow\backups:'
    Get-ChildItem $Xflow.Backups -Filter 'xflow_*.bak' | Sort-Object Name | ForEach-Object { '  ' + ($_.BaseName -replace '^xflow_', '') }
    return
}
if ((Read-Host "Overwrite the current data with backup ${Stamp}? Type YES to continue") -ne 'YES') { return }

try {
    $instance = Get-XflowSqlInstance
    $db = $Xflow.Database
    try { Write-Log ("current data saved first as backup {0}" -f (Backup-Xflow $instance 3650)) }
    catch { Write-Warn "could not back up the current data first: $($_.Exception.Message)" }
    Stop-XflowPool
    try {
        Invoke-Sql $instance "IF DB_ID(N'$db') IS NOT NULL ALTER DATABASE [$db] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;" | Out-Null
        # MOVE each file to this instance's data/log folders: the backup may come from another server or SQL version.
        $file = $bak.Replace("'", "''")
        $dataDir = [string](Invoke-Sql $instance "SELECT CAST(SERVERPROPERTY('InstanceDefaultDataPath') AS nvarchar(260))")
        $logDir = [string](Invoke-Sql $instance "SELECT CAST(SERVERPROPERTY('InstanceDefaultLogPath') AS nvarchar(260))")
        $moves = foreach ($f in (Invoke-SqlTable $instance "RESTORE FILELISTONLY FROM DISK = N'$file'").Rows) {
            $dir = if ($f.Type -eq 'L') { $logDir } else { $dataDir }
            $ext = if ($f.Type -eq 'L') { '_log.ldf' } else { '.mdf' }
            "MOVE N'{0}' TO N'{1}'" -f $f.LogicalName.Replace("'", "''"), (Join-Path $dir ("$db" + $(if ($f.FileId -gt 2) { "_$($f.FileId)" } else { '' }) + $ext)).Replace("'", "''")
        }
        Invoke-Sql $instance ("RESTORE DATABASE [{0}] FROM DISK = N'{1}' WITH REPLACE, CHECKSUM, {2};" -f $db, $file, ($moves -join ', ')) | Out-Null
    } finally {
        Invoke-Sql $instance "IF DB_ID(N'$db') IS NOT NULL ALTER DATABASE [$db] SET MULTI_USER;" | Out-Null
    }
    Write-Log "database restored from $bak"
    $zip = Join-Path $Xflow.Backups "appdata_$Stamp.zip"
    if (Test-Path $zip) {
        Get-ChildItem $Xflow.Data | Remove-Item -Recurse -Force
        Expand-Archive $zip -DestinationPath $Xflow.Data -Force
        Write-Log "uploaded files restored from $zip"
    }
    Start-XflowPool
    if (Test-XflowHealth) { Write-Log "restored backup $Stamp" 'Green' } else { throw 'website is not answering: see Event Viewer > Windows Logs > Application' }
} catch {
    Write-Log "FAILED: $($_.Exception.Message)" 'Red'
    exit 1
}
