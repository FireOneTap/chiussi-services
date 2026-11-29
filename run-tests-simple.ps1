# Script de test automatise
Write-Host "Attendre que le serveur soit pret..." -ForegroundColor Yellow

$maxAttempts = 30
$attempt = 0
$ready = $false

while ($attempt -lt $maxAttempts -and -not $ready) {
    try {
        $req = [System.Net.HttpWebRequest]::Create('http://localhost:3000')
        $req.Timeout = 2000
        $resp = $req.GetResponse()
        $ready = $true
        $resp.Close()
        Write-Host "Serveur pret!" -ForegroundColor Green
    }
    catch {
        $attempt++
        Start-Sleep -Seconds 1
        Write-Host "." -NoNewline
    }
}

if (-not $ready) {
    Write-Host "`nServeur non accessible" -ForegroundColor Red
    exit 1
}

Write-Host "`n`nEXECUTION DES TESTS" -ForegroundColor Cyan

# TEST 1
Write-Host "`nTEST 1: Middleware Authentication" -ForegroundColor Yellow
try {
    $req = [System.Net.HttpWebRequest]::Create('http://localhost:3000/dashboard')
    $req.AllowAutoRedirect = $false
    $req.Timeout = 5000
    $resp = $req.GetResponse()
    $status = $resp.StatusCode
    $location = $resp.Headers['Location']
    $resp.Close()
    
    Write-Host "Status: $status"
    Write-Host "Location: $location"
    if ($status -eq "307" -and $location -eq "/login") {
        Write-Host "PASSE" -ForegroundColor Green
    }
} catch {
    Write-Host "ERROR: $_" -ForegroundColor Red
}

# TEST 2
Write-Host "`nTEST 2: Create Ticket Valid Data" -ForegroundColor Yellow
try {
    $body = '{"service_type":"menage","full_name":"Jean Dupont","email":"jean@test.com","phone":"0612345678","city":"Paris","description":"Test"}'
    
    $req = [System.Net.HttpWebRequest]::Create('http://localhost:3000/api/tickets/create')
    $req.Method = "POST"
    $req.ContentType = "application/json"
    $req.Timeout = 5000
    
    $stream = $req.GetRequestStream()
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($body)
    $stream.Write($bytes, 0, $bytes.Length)
    $stream.Close()
    
    $resp = $req.GetResponse()
    $status = [int]$resp.StatusCode
    $reader = New-Object System.IO.StreamReader($resp.GetResponseStream())
    $responseBody = $reader.ReadToEnd()
    $reader.Close()
    $resp.Close()
    
    Write-Host "Status: $status"
    Write-Host "Response: $responseBody"
    if ($status -eq 201) {
        Write-Host "PASSE" -ForegroundColor Green
    }
} catch {
    Write-Host "ERROR: $_" -ForegroundColor Red
}

# TEST 3
Write-Host "`nTEST 3: Invalid Service Type" -ForegroundColor Yellow
try {
    $body = '{"service_type":"invalid_service"}'
    
    $req = [System.Net.HttpWebRequest]::Create('http://localhost:3000/api/tickets/create')
    $req.Method = "POST"
    $req.ContentType = "application/json"
    $req.Timeout = 5000
    
    $stream = $req.GetRequestStream()
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($body)
    $stream.Write($bytes, 0, $bytes.Length)
    $stream.Close()
    
    try {
        $resp = $req.GetResponse()
        $status = [int]$resp.StatusCode
    } catch {
        $status = [int]$_.Exception.Response.StatusCode
    }
    
    Write-Host "Status: $status"
    if ($status -eq 400) {
        Write-Host "PASSE" -ForegroundColor Green
    }
} catch {
    Write-Host "ERROR: $_" -ForegroundColor Red
}

# TEST 4
Write-Host "`nTEST 4: Security Headers" -ForegroundColor Yellow
try {
    $req = [System.Net.HttpWebRequest]::Create('http://localhost:3000')
    $req.Timeout = 5000
    $resp = $req.GetResponse()
    
    $cto = $resp.Headers['X-Content-Type-Options']
    $xfo = $resp.Headers['X-Frame-Options']
    $xss = $resp.Headers['X-XSS-Protection']
    $csp = $resp.Headers['Content-Security-Policy']
    
    $resp.Close()
    
    Write-Host "X-Content-Type-Options: $cto"
    Write-Host "X-Frame-Options: $xfo"
    Write-Host "X-XSS-Protection: $xss"
    if ($cto -and $xfo -and $xss -and $csp) {
        Write-Host "PASSE" -ForegroundColor Green
    }
} catch {
    Write-Host "ERROR: $_" -ForegroundColor Red
}

# TEST 5
Write-Host "`nTEST 5: Invalid Email" -ForegroundColor Yellow
try {
    $body = '{"email":"not-an-email"}'
    
    $req = [System.Net.HttpWebRequest]::Create('http://localhost:3000/api/tickets/create')
    $req.Method = "POST"
    $req.ContentType = "application/json"
    $req.Timeout = 5000
    
    $stream = $req.GetRequestStream()
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($body)
    $stream.Write($bytes, 0, $bytes.Length)
    $stream.Close()
    
    try {
        $resp = $req.GetResponse()
        $status = [int]$resp.StatusCode
    } catch {
        $status = [int]$_.Exception.Response.StatusCode
    }
    
    Write-Host "Status: $status"
    if ($status -eq 400) {
        Write-Host "PASSE" -ForegroundColor Green
    }
} catch {
    Write-Host "ERROR: $_" -ForegroundColor Red
}

# TEST 6
Write-Host "`nTEST 6: Invalid Phone" -ForegroundColor Yellow
try {
    $body = '{"service_type":"menage","full_name":"Test","email":"test@example.com","phone":"123","city":"Paris","description":"Test"}'
    
    $req = [System.Net.HttpWebRequest]::Create('http://localhost:3000/api/tickets/create')
    $req.Method = "POST"
    $req.ContentType = "application/json"
    $req.Timeout = 5000
    
    $stream = $req.GetRequestStream()
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($body)
    $stream.Write($bytes, 0, $bytes.Length)
    $stream.Close()
    
    try {
        $resp = $req.GetResponse()
        $status = [int]$resp.StatusCode
    } catch {
        $status = [int]$_.Exception.Response.StatusCode
    }
    
    Write-Host "Status: $status"
    if ($status -eq 400) {
        Write-Host "PASSE" -ForegroundColor Green
    }
} catch {
    Write-Host "ERROR: $_" -ForegroundColor Red
}

Write-Host "`n`nFIN DES TESTS" -ForegroundColor Cyan
