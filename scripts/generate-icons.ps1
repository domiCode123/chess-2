Add-Type -AssemblyName System.Drawing

$outDir = Join-Path (Split-Path -Parent $PSScriptRoot) "icons"
if (-not (Test-Path $outDir)) {
    New-Item -ItemType Directory -Path $outDir | Out-Null
}

function New-Chess2Icon {
    param(
        [int]$Size,
        [string]$OutputPath,
        [bool]$Maskable = $false
    )

    $bmp = New-Object System.Drawing.Bitmap($Size, $Size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

    # Background gradient
    $rect = New-Object System.Drawing.Rectangle(0, 0, $Size, $Size)
    $c1 = [System.Drawing.Color]::FromArgb(255, 30, 41, 59)
    $c2 = [System.Drawing.Color]::FromArgb(255, 15, 23, 42)
    $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, $c1, $c2, 45)
    $g.FillRectangle($bgBrush, $rect)
    $bgBrush.Dispose()

    $scale = if ($Maskable) { 0.72 } else { 0.88 }
    $cx = $Size / 2.0
    $cy = $Size / 2.0
    $u = ($Size * $scale) / 512.0

    # Subtle rounded border frame for non-maskable
    if (-not $Maskable) {
        $pad = [float](22 * $u)
        $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(110, 56, 189, 248), [float]([Math]::Max(2, 6 * $u)))
        $g.DrawRectangle($pen, $pad, $pad, $Size - 2 * $pad, $Size - 2 * $pad)
        $pen.Dispose()
    }

    # Helper to convert design coordinates (centered at 0,0) to pixel coordinates
    function Pt([double]$x, [double]$y) {
        return New-Object System.Drawing.PointF([float]($cx + $x * $u), [float]($cy + ($y + 10) * $u))
    }

    # Base pedestal
    $whiteBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 248, 250, 252))
    $slateBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 203, 213, 225))
    $g.FillRectangle($whiteBrush, [float]($cx - 112 * $u), [float]($cy + 114 * $u), [float](224 * $u), [float](28 * $u))
    $g.FillRectangle($slateBrush, [float]($cx - 98 * $u), [float]($cy + 94 * $u), [float](196 * $u), [float](20 * $u))
    $whiteBrush.Dispose()
    $slateBrush.Dispose()

    # Stylized crown/knight body
    $bodyPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $pts = [System.Drawing.PointF[]]@(
        (Pt -86 84),
        (Pt -80 -10),
        (Pt -58 -60),
        (Pt -32 -84),
        (Pt -52 -124),
        (Pt -8 -98),
        (Pt 4 -136),
        (Pt 32 -98),
        (Pt 74 -72),
        (Pt 94 -20),
        (Pt 88 38),
        (Pt 72 84)
    )
    $bodyPath.AddPolygon($pts)

    $a1 = [System.Drawing.Color]::FromArgb(255, 56, 189, 248)
    $a2 = [System.Drawing.Color]::FromArgb(255, 99, 102, 241)
    $accentBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, $a1, $a2, 60)
    $g.FillPath($accentBrush, $bodyPath)
    $accentBrush.Dispose()
    $bodyPath.Dispose()

    # Eye dot
    $darkBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 15, 23, 42))
    $eyeR = [float](11 * $u)
    $g.FillEllipse($darkBrush, [float]($cx - 24 * $u - $eyeR), [float]($cy - 34 * $u - $eyeR), 2 * $eyeR, 2 * $eyeR)

    # Diagonal accent cut
    $cutPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(140, 15, 23, 42), [float]([Math]::Max(2, 10 * $u)))
    $cutPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $cutPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $g.DrawLine($cutPen, (Pt -52 34), (Pt 46 34))
    $cutPen.Dispose()

    # "2" badge circle
    $bx = [float]($cx + 90 * $u)
    $by = [float]($cy - 92 * $u)
    $br = [float](48 * $u)
    $g.FillEllipse($darkBrush, $bx - $br, $by - $br, 2 * $br, 2 * $br)
    $badgePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 56, 189, 248), [float]([Math]::Max(2, 8 * $u)))
    $g.DrawEllipse($badgePen, $bx - $br, $by - $br, 2 * $br, 2 * $br)
    $badgePen.Dispose()
    $darkBrush.Dispose()

    $fontSize = [float]([Math]::Max(10, 56 * $u))
    $font = New-Object System.Drawing.Font("Segoe UI", $fontSize, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
    $sf = New-Object System.Drawing.StringFormat
    $sf.Alignment = [System.Drawing.StringAlignment]::Center
    $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
    $textBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 248, 250, 252))
    $g.DrawString("2", $font, $textBrush, $bx, $by + [float](2 * $u), $sf)
    $textBrush.Dispose()
    $sf.Dispose()
    $font.Dispose()

    $g.Dispose()
    $bmp.Save($OutputPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Host "Generated $OutputPath ($Size x $Size)"
}

New-Chess2Icon -Size 192 -OutputPath (Join-Path $outDir "icon-192.png") -Maskable $false
New-Chess2Icon -Size 512 -OutputPath (Join-Path $outDir "icon-512.png") -Maskable $false
New-Chess2Icon -Size 512 -OutputPath (Join-Path $outDir "icon-maskable-512.png") -Maskable $true
