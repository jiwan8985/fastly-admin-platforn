param (
    [string]$Action = ""
)

# Set Output Encoding to UTF-8
$OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$PSScriptRoot = Split-Path -Parent -Path $MyInvocation.MyCommand.Definition

# If no action parameter was passed, prompt the user
if ([string]::IsNullOrEmpty($Action)) {
    Write-Host "`n=========================================" -ForegroundColor Cyan
    Write-Host "   Fastly Admin Platform Developer CLI" -ForegroundColor Cyan
    Write-Host "=========================================" -ForegroundColor Cyan
    Write-Host " 1) dev     - Start Dev Servers (Backend + Frontend)"
    Write-Host " 2) install - Install Dependencies (NPM + Cargo Check)"
    Write-Host " 3) build   - Build for Production (Rust Release + Next Build)"
    Write-Host " 4) clean   - Terminate processes on ports 3000/3001"
    Write-Host " q) exit    - Exit script"
    Write-Host "=========================================" -ForegroundColor Cyan
    
    $choice = Read-Host "Select an option [1-4, q]"
    switch ($choice) {
        "1" { $Action = "dev" }
        "2" { $Action = "install" }
        "3" { $Action = "build" }
        "4" { $Action = "clean" }
        default { return }
    }
}

# Run the selected action
switch ($Action) {
    "dev" {
        Write-Host "`n=== Starting Dev Servers ===" -ForegroundColor Cyan
        
        # Auto-detect and terminate existing processes on ports 3000 and 3001
        foreach ($port in @(3000, 3001)) {
            $conn = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue | Select-Object -First 1
            if ($conn) {
                $targetPid = $conn.OwningProcess
                $proc = Get-Process -Id $targetPid -ErrorAction SilentlyContinue
                $procName = if ($proc) { $proc.ProcessName } else { "Unknown" }
                Write-Host "[!] Port $port is occupied by PID $targetPid ($procName). Auto-terminating..." -ForegroundColor Yellow
                Stop-Process -Id $targetPid -Force -ErrorAction SilentlyContinue
                Start-Sleep -Milliseconds 400 # Allow socket to free
            }
        }
        
        # Launch Rust backend in a separate terminal
        Write-Host "[i] Launching Rust backend on port 3001..." -ForegroundColor Gray
        Start-Process powershell.exe -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\backend'; Write-Host 'Starting Rust Backend on port 3001...' -ForegroundColor Cyan; cargo run"

        # Launch Next.js frontend in a separate terminal
        Write-Host "[i] Launching Next.js frontend on port 3000..." -ForegroundColor Gray
        Start-Process powershell.exe -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\frontend'; Write-Host 'Starting Next.js Frontend on port 3000...' -ForegroundColor Cyan; npm run dev"

        Write-Host "[+] Both servers started successfully!" -ForegroundColor Green
    }

    "install" {
        Write-Host "`n=== Installing Dependencies ===" -ForegroundColor Cyan
        
        Write-Host "[i] Running npm install in frontend..." -ForegroundColor Gray
        if (Test-Path "$PSScriptRoot\frontend") {
            cd "$PSScriptRoot\frontend"
            cmd.exe /c npm install
        }

        Write-Host "`n[i] Running cargo check in backend..." -ForegroundColor Gray
        if (Test-Path "$PSScriptRoot\backend") {
            cd "$PSScriptRoot\backend"
            cmd.exe /c cargo check
        }

        cd $PSScriptRoot
        Write-Host "`n[+] Dependencies verification and installation complete." -ForegroundColor Green
    }

    "build" {
        Write-Host "`n=== Building for Production ===" -ForegroundColor Cyan
        
        Write-Host "[i] Building Rust release binary..." -ForegroundColor Gray
        if (Test-Path "$PSScriptRoot\backend") {
            cd "$PSScriptRoot\backend"
            cmd.exe /c cargo build --release
        }

        Write-Host "`n[i] Building Next.js production bundle..." -ForegroundColor Gray
        if (Test-Path "$PSScriptRoot\frontend") {
            cd "$PSScriptRoot\frontend"
            cmd.exe /c npm run build
        }

        cd $PSScriptRoot
        Write-Host "`n[+] Production build complete." -ForegroundColor Green
    }

    "clean" {
        Write-Host "`n=== Cleaning Port 3000/3001 Processes ===" -ForegroundColor Cyan
        $killedAny = $false
        foreach ($port in @(3000, 3001)) {
            $conn = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue | Select-Object -First 1
            if ($conn) {
                $targetPid = $conn.OwningProcess
                Write-Host "[!] Killing process PID $targetPid on port $port..." -ForegroundColor Yellow
                Stop-Process -Id $targetPid -Force -ErrorAction SilentlyContinue
                $killedAny = $true
            }
        }
        if (-not $killedAny) {
            Write-Host "[i] No processes found running on ports 3000 or 3001." -ForegroundColor Gray
        } else {
            Write-Host "[+] Successfully released ports." -ForegroundColor Green
        }
    }
}
