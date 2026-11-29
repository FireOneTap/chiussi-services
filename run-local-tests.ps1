# Script de tests locaux simplifié
# A exécuter dans Terminal 2 pendant que npm run dev tourne dans Terminal 1

Write-Host "`n=== TESTS LOCAUX ===" -ForegroundColor Cyan

# Attendre que le serveur soit pret
Write-Host "Attendre que le serveur soit pret..." -ForegroundColor Yellow
$attempt = 0
$ready = $false
while ($attempt -lt 20 -and -not $ready) {
    try {
        $req = [System.Net.HttpWebRequest]::Create('http://localhost:3000')
        $req.Timeout = 1000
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
    Write-Host "`nERREUR: Serveur non accessible. Verifiez que npm run dev tourne!" -ForegroundColor Red
    exit 1
}

$passed = 0
$failed = 0

# TEST 1
Write-Host "`n[TEST 1] Middleware Authentication" -ForegroundColor Yellow
try {
    $req = [System.Net.HttpWebRequest]::Create('http://localhost:3000/dashboard')
    $req.AllowAutoRedirect = $false
    $req.Timeout = 5000
    $resp = $req.GetResponse()
    $status = [int]$resp.StatusCode
    $location = $resp.Headers['Location']
    $resp.Close()
    
    if ($status -eq 307 -and $location -eq "/login") {
        Write-Host "PASS: Status=$status, Location=$location" -ForegroundColor Green
        $passed++
    } else {
        Write-Host "FAIL: Status=$status (attendu 307), Location=$location (attendu /login)" -ForegroundColor Red
        $failed++
    }
} catch {
    Write-Host "ERROR: $_" -ForegroundColor Red
    $failed++
}

# TEST 2
Write-Host "`n[TEST 2] Create Ticket (Valid Data)" -ForegroundColor Yellow
try {
    $body = '{"service_type":"menage","full_name":"Jean","email":"jean@test.com","phone":"0612345678","city":"Paris","description":"Test"}'
    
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
    
    if ($status -eq 201 -and $responseBody -like '*"success":true*') {
        Write-Host "PASS: Status=$status, Response has success:true" -ForegroundColor Green
        $passed++
    } else {
        Write-Host "FAIL: Status=$status (attendu 201)" -ForegroundColor Red
        Write-Host "Response: $responseBody" -ForegroundColor Red
        $failed++
    }
} catch {
    Write-Host "ERROR: $_" -ForegroundColor Red
    $failed++
}

# TEST 3
Write-Host "`n[TEST 3] Invalid Service Type" -ForegroundColor Yellow
try {
    $body = '{"service_type":"invalid"}'
    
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
        $resp.Close()
    } catch {
        $status = [int]$_.Exception.Response.StatusCode
    }
    
    if ($status -eq 400) {
        Write-Host "PASS: Status=$status (validation error)" -ForegroundColor Green
        $passed++
    } else {
        Write-Host "FAIL: Status=$status (attendu 400)" -ForegroundColor Red
        $failed++
    }
} catch {
    Write-Host "ERROR: $_" -ForegroundColor Red
    $failed++
}

# TEST 4
Write-Host "`n[TEST 4] Security Headers" -ForegroundColor Yellow
try {
    $req = [System.Net.HttpWebRequest]::Create('http://localhost:3000')
    $req.Timeout = 5000
    $resp = $req.GetResponse()
    
    $cto = $resp.Headers['X-Content-Type-Options']
    $xfo = $resp.Headers['X-Frame-Options']
    $xss = $resp.Headers['X-XSS-Protection']
    $csp = $resp.Headers['Content-Security-Policy']
    
    $resp.Close()
    
    if ($cto -and $xfo -and $xss -and $csp) {
        Write-Host "PASS: All headers present" -ForegroundColor Green
        Write-Host "  - X-Content-Type-Options: $cto" -ForegroundColor Green
        Write-Host "  - X-Frame-Options: $xfo" -ForegroundColor Green
        Write-Host "  - X-XSS-Protection: $xss" -ForegroundColor Green
        Write-Host "  - CSP: $(if ($csp.Length -gt 50) { $csp.Substring(0, 50) + '...' } else { $csp })" -ForegroundColor Green
        $passed++
    } else {
        Write-Host "FAIL: Missing headers" -ForegroundColor Red
        Write-Host "  - X-Content-Type-Options: $cto" -ForegroundColor Red
        Write-Host "  - X-Frame-Options: $xfo" -ForegroundColor Red
        Write-Host "  - X-XSS-Protection: $xss" -ForegroundColor Red
        Write-Host "  - CSP: $csp" -ForegroundColor Red
        $failed++
    }
} catch {
    Write-Host "ERROR: $_" -ForegroundColor Red
    $failed++
}

# TEST 5
Write-Host "`n[TEST 5] Invalid Email" -ForegroundColor Yellow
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
        $resp.Close()
    } catch {
        $status = [int]$_.Exception.Response.StatusCode
    }
    
    if ($status -eq 400) {
        Write-Host "PASS: Status=$status (validation error)" -ForegroundColor Green
        $passed++
    } else {
        Write-Host "FAIL: Status=$status (attendu 400)" -ForegroundColor Red
        $failed++
    }
} catch {
    Write-Host "ERROR: $_" -ForegroundColor Red
    $failed++
}

# TEST 6
Write-Host "`n[TEST 6] Invalid Phone" -ForegroundColor Yellow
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
        $resp.Close()
    } catch {
        $status = [int]$_.Exception.Response.StatusCode
    }
    
    if ($status -eq 400) {
        Write-Host "PASS: Status=$status (validation error)" -ForegroundColor Green
        $passed++
    } else {
        Write-Host "FAIL: Status=$status (attendu 400)" -ForegroundColor Red
        $failed++
    }
} catch {
    Write-Host "ERROR: $_" -ForegroundColor Red
    $failed++
}

# Resume
Write-Host "`n`n=== RESUME ===" -ForegroundColor Cyan
Write-Host "PASSED: $passed/6" -ForegroundColor Green
Write-Host "FAILED: $failed/6" -ForegroundColor Red

if ($failed -eq 0) {
    Write-Host "`nALL TESTS PASSED! Ready for Vercel deployment." -ForegroundColor Green
} else {
    Write-Host "`nSome tests failed. Check the errors above." -ForegroundColor Red
}
