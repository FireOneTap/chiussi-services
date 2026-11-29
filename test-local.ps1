# Test local avec PowerShell
# À exécuter dans un AUTRE terminal que le serveur dev

Write-Host "`n╔════════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║          TESTS LOCAUX - VÉRIFICATION DES CORRECTIONS       ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════════════════════════╝`n" -ForegroundColor Cyan

Write-Host "Prérequis: npm run dev est en cours d'exécution dans un autre terminal" -ForegroundColor Yellow
Write-Host "Serveur accessible à: http://localhost:3000`n" -ForegroundColor Yellow

Start-Sleep -Seconds 1

# TEST 1: Middleware redirect
Write-Host "`n═══ TEST 1: MIDDLEWARE AUTHENTICATION ===" -ForegroundColor Green
Write-Host "Test: Accéder à /dashboard SANS token (doit rediriger à /login)`n" -ForegroundColor White

try {
    $req = [System.Net.HttpWebRequest]::Create('http://localhost:3000/dashboard')
    $req.AllowAutoRedirect = $false
    $req.Timeout = 5000
    $resp = $req.GetResponse()
    
    Write-Host "✅ Status: $($resp.StatusCode)" -ForegroundColor Green
    Write-Host "✅ Location Header: $($resp.Headers['Location'])" -ForegroundColor Green
    
    if ($resp.StatusCode -eq 307 -and $resp.Headers['Location'] -like "*login*") {
        Write-Host "✅ Middleware fonctionne correctement!`n" -ForegroundColor Green
    } else {
        Write-Host "⚠️  Redirection incorrecte`n" -ForegroundColor Yellow
    }
} catch {
    Write-Host "❌ Erreur: $_`n" -ForegroundColor Red
}

# TEST 2: Create ticket (valid)
Write-Host "`n═══ TEST 2: CRÉER TICKET (DONNÉES VALIDES) ===" -ForegroundColor Green
Write-Host "Test: POST /api/tickets/create avec données valides`n" -ForegroundColor White

try {
    $body = @{
        service_type = "menage"
        full_name = "Jean Dupont"
        email = "jean@example.com"
        phone = "0612345678"
        city = "Paris"
        description = "Test de création de ticket"
    } | ConvertTo-Json

    $req = [System.Net.HttpWebRequest]::Create('http://localhost:3000/api/tickets/create')
    $req.Method = "POST"
    $req.ContentType = "application/json"
    $req.Timeout = 5000
    
    $stream = $req.GetRequestStream()
    $writer = [System.IO.StreamWriter]::new($stream)
    $writer.Write($body)
    $writer.Close()
    
    $resp = $req.GetResponse()
    $reader = [System.IO.StreamReader]::new($resp.GetResponseStream())
    $result = $reader.ReadToEnd()
    
    Write-Host "✅ Status: $($resp.StatusCode)" -ForegroundColor Green
    Write-Host "✅ Response: $result`n" -ForegroundColor Green
} catch {
    Write-Host "❌ Erreur: $_`n" -ForegroundColor Red
}

# TEST 3: Validation Zod (invalid data)
Write-Host "`n═══ TEST 3: VALIDATION ZOD (DONNÉES INVALIDES) ===" -ForegroundColor Green
Write-Host "Test: POST /api/tickets/create avec service_type invalide (doit retourner 400)`n" -ForegroundColor White

try {
    $body = @{
        service_type = "invalid_service_type"
    } | ConvertTo-Json

    $req = [System.Net.HttpWebRequest]::Create('http://localhost:3000/api/tickets/create')
    $req.Method = "POST"
    $req.ContentType = "application/json"
    $req.Timeout = 5000
    
    $stream = $req.GetRequestStream()
    $writer = [System.IO.StreamWriter]::new($stream)
    $writer.Write($body)
    $writer.Close()
    
    $resp = $req.GetResponse()
} catch [System.Net.WebException] {
    $resp = $_.Exception.Response
    $reader = [System.IO.StreamReader]::new($resp.GetResponseStream())
    $result = $reader.ReadToEnd()
    
    Write-Host "✅ Status: $($resp.StatusCode)" -ForegroundColor Green
    if ($resp.StatusCode -eq "BadRequest") {
        Write-Host "✅ Réponse d'erreur: $result`n" -ForegroundColor Green
        Write-Host "✅ Validation Zod fonctionne correctement!`n" -ForegroundColor Green
    }
} catch {
    Write-Host "❌ Erreur: $_`n" -ForegroundColor Red
}

# TEST 4: Security Headers
Write-Host "`n═══ TEST 4: SECURITY HEADERS ===" -ForegroundColor Green
Write-Host "Test: Vérifier les headers de sécurité`n" -ForegroundColor White

try {
    $req = [System.Net.HttpWebRequest]::Create('http://localhost:3000')
    $req.Method = "HEAD"
    $req.Timeout = 5000
    $resp = $req.GetResponse()
    
    $headers = @{
        "X-Content-Type-Options" = $resp.Headers['X-Content-Type-Options']
        "X-Frame-Options" = $resp.Headers['X-Frame-Options']
        "X-XSS-Protection" = $resp.Headers['X-XSS-Protection']
        "Content-Security-Policy" = $resp.Headers['Content-Security-Policy']
    }
    
    Write-Host "✅ Vérification des headers:" -ForegroundColor Green
    foreach ($header in $headers.Keys) {
        $value = $headers[$header]
        if ($value) {
            Write-Host "  ✅ $header : $($value.Substring(0, [Math]::Min(50, $value.Length)))..." -ForegroundColor Green
        } else {
            Write-Host "  ❌ $header : MANQUANT" -ForegroundColor Red
        }
    }
    Write-Host ""
} catch {
    Write-Host "❌ Erreur: $_`n" -ForegroundColor Red
}

Write-Host "`n╔════════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║              TESTS COMPLÉTÉS                               ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════════════════════════╝`n" -ForegroundColor Cyan
