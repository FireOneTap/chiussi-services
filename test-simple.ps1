$uri = "http://localhost:3000/dashboard"
$req = [System.Net.HttpWebRequest]::Create($uri)
$req.AllowAutoRedirect = $false
$req.Timeout = 5000

Write-Host "TEST 1: Middleware authentication" -ForegroundColor Green
try {
    $resp = $req.GetResponse()
    Write-Host "Status: $($resp.StatusCode)"
    Write-Host "Location: $($resp.Headers['Location'])"
} catch [System.Net.WebException] {
    $resp = $_.Exception.Response
    Write-Host "Status: $($resp.StatusCode)"
    Write-Host "Location: $($resp.Headers['Location'])"
}
