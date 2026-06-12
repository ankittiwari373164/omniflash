# setup-task.ps1 — registers a daily task that wakes the PC and runs Flow Studio.
# Run ONCE in PowerShell as Administrator.
$ProjectDir = $PSScriptRoot
$BatFile    = "$ProjectDir\run-pc.bat"
$TaskName   = "FlowStudio"
$RunTime    = "08:00"

if (-not (Test-Path $BatFile)) { Write-Host "ERROR: run-pc.bat not found in $ProjectDir" -ForegroundColor Red; exit 1 }

$action  = New-ScheduledTaskAction -Execute $BatFile -WorkingDirectory $ProjectDir
$trigger = New-ScheduledTaskTrigger -Daily -At $RunTime
$settings = New-ScheduledTaskSettingsSet -WakeToRun -AllowStartIfOnBatteries `
            -DontStopIfGoingOnBatteries -StartWhenAvailable `
            -ExecutionTimeLimit (New-TimeSpan -Hours 2)
$principal = New-ScheduledTaskPrincipal -UserId "$env:USERNAME" -LogonType S4U -RunLevel Limited

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger `
    -Settings $settings -Principal $principal -Description "Flow Studio daily worker" -Force

Write-Host "Task '$TaskName' registered — runs daily at $RunTime and wakes the PC." -ForegroundColor Green
Write-Host "Test now:  Start-ScheduledTask -TaskName $TaskName" -ForegroundColor Cyan
