param(
    [int]$Port = 8080
)

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Prefix = "http://localhost:$Port/"

$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Prefix)
$Listener.Start()

Write-Host "====================================================" -ForegroundColor Cyan
Write-Host " LDROBOT D300 Radar Monitor Server is running!" -ForegroundColor Green
Write-Host " URL: $Prefix" -ForegroundColor Yellow
Write-Host " Please open in Google Chrome or Microsoft Edge." -ForegroundColor White
Write-Host " Press Ctrl+C in this window to stop the server." -ForegroundColor Gray
Write-Host "====================================================" -ForegroundColor Cyan

# Auto-open default browser
Start-Process $Prefix

$MimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".png"  = "image/png"
    ".svg"  = "image/svg+xml"
    ".ico"  = "image/x-icon"
}

try {
    while ($Listener.IsListening) {
        $Context = $Listener.GetContext()
        $Request = $Context.Request
        $Response = $Context.Response

        $RelPath = $Request.Url.AbsolutePath.TrimStart("/")
        if ([string]::IsNullOrWhiteSpace($RelPath)) {
            $RelPath = "index.html"
        }

        $SafePath = Join-Path $Root ($RelPath -replace "/", "\")
        if ((Test-Path $SafePath -PathType Leaf) -and ($SafePath.StartsWith($Root))) {
            $Ext = [System.IO.Path]::GetExtension($SafePath).ToLower()
            $Response.ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
            $Response.Headers.Add("Cache-Control", "no-store, no-cache, must-revalidate")
            $Bytes = [System.IO.File]::ReadAllBytes($SafePath)
            $Response.ContentLength64 = $Bytes.Length
            $Response.StatusCode = 200
            $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
        } else {
            $Response.StatusCode = 404
            $NotFound = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
            $Response.OutputStream.Write($NotFound, 0, $NotFound.Length)
        }
        $Response.OutputStream.Close()
    }
} finally {
    $Listener.Stop()
    $Listener.Close()
}
