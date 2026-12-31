param(
    [int]$Port = 8080,
    [string]$Root = $PSScriptRoot
)

$ErrorActionPreference = "Stop"
$Root = [System.IO.Path]::GetFullPath($Root)
$Prefix = "http://localhost:$Port/"

$MimeTypes = @{
    ".html"        = "text/html; charset=utf-8"
    ".htm"         = "text/html; charset=utf-8"
    ".css"         = "text/css; charset=utf-8"
    ".js"          = "application/javascript; charset=utf-8"
    ".mjs"         = "application/javascript; charset=utf-8"
    ".json"        = "application/json; charset=utf-8"
    ".webmanifest" = "application/manifest+json; charset=utf-8"
    ".svg"         = "image/svg+xml"
    ".png"         = "image/png"
    ".jpg"         = "image/jpeg"
    ".jpeg"        = "image/jpeg"
    ".ico"         = "image/x-icon"
    ".woff2"       = "font/woff2"
}

$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Prefix)
$Listener.Start()

Write-Host "Chess 2 PWA Server laeuft auf $Prefix"
Write-Host "Root: $Root"
Write-Host "Druecke Strg+C zum Beenden."

try {
    while ($Listener.IsListening) {
        $Context = $Listener.GetContext()
        $Request = $Context.Request
        $Response = $Context.Response

        try {
            $RelPath = [System.Uri]::UnescapeDataString($Request.Url.AbsolutePath)
            if ($RelPath -eq "/" -or [string]::IsNullOrWhiteSpace($RelPath)) {
                $RelPath = "/index.html"
            }

            $Candidate = [System.IO.Path]::GetFullPath((Join-Path $Root ($RelPath.TrimStart("/") -replace "/", "\")))

            # Block directory traversal
            if (-not $Candidate.StartsWith($Root, [System.StringComparison]::OrdinalIgnoreCase)) {
                $Response.StatusCode = 403
                $Bytes = [System.Text.Encoding]::UTF8.GetBytes("403 Forbidden")
                $Response.ContentType = "text/plain; charset=utf-8"
                $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
                $Response.Close()
                continue
            }

            if (Test-Path -Path $Candidate -PathType Container) {
                $Candidate = Join-Path $Candidate "index.html"
            }

            if (-not (Test-Path -Path $Candidate -PathType Leaf)) {
                $Response.StatusCode = 404
                $Bytes = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found: $RelPath")
                $Response.ContentType = "text/plain; charset=utf-8"
                $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
                $Response.Close()
                continue
            }

            $Ext = [System.IO.Path]::GetExtension($Candidate).ToLowerInvariant()
            $ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }

            $Bytes = [System.IO.File]::ReadAllBytes($Candidate)
            $Response.StatusCode = 200
            $Response.ContentType = $ContentType
            $Response.ContentLength64 = $Bytes.Length
            if ($Ext -eq ".js" -or $Ext -eq ".html" -or $Ext -eq ".css" -or $Ext -eq ".webmanifest") {
                $Response.Headers.Add("Cache-Control", "no-cache")
            }
            $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
            $Response.Close()
        } catch {
            try {
                $Response.StatusCode = 500
                $Response.Close()
            } catch {}
        }
    }
} finally {
    $Listener.Stop()
    $Listener.Close()
}
