# Rebuild raster brand assets with Windows System.Drawing; no third-party tools.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$assetDirectory = Join-Path $PSScriptRoot '../public'
function New-BrandIcon([int] $size, [bool] $favicon) {
    $bitmap = [System.Drawing.Bitmap]::new(1024, 1024)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.ScaleTransform(16, 16)
    $dark = [System.Drawing.ColorTranslator]::FromHtml('#11151b')
    $lime = [System.Drawing.ColorTranslator]::FromHtml('#c5ff63')
    $light = [System.Drawing.ColorTranslator]::FromHtml('#f3f5f7')
    if ($favicon) {
        $graphics.Clear([System.Drawing.Color]::Transparent)
        $background = [System.Drawing.Drawing2D.GraphicsPath]::new()
        $background.AddArc(0, 0, 34, 34, 180, 90)
        $background.AddArc(30, 0, 34, 34, 270, 90)
        $background.AddArc(30, 30, 34, 34, 0, 90)
        $background.AddArc(0, 30, 34, 34, 90, 90)
        $background.CloseFigure()
        $backgroundBrush = [System.Drawing.SolidBrush]::new($lime)
        $graphics.FillPath($backgroundBrush, $background)
        $backgroundBrush.Dispose(); $background.Dispose()
        $ink = $dark
    } else { $graphics.Clear($dark); $ink = $light }
    $pen = [System.Drawing.Pen]::new($ink, 9)
    $pen.StartCap = $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    $points = [System.Drawing.PointF[]] @(
        [System.Drawing.PointF]::new(14,24), [System.Drawing.PointF]::new(22,48),
        [System.Drawing.PointF]::new(32,30), [System.Drawing.PointF]::new(41,48),
        [System.Drawing.PointF]::new(50,26)
    )
    $graphics.DrawLines($pen, $points)
    if ($favicon) { $sparkColor = $dark } else { $sparkColor = $lime }
    $brush = [System.Drawing.SolidBrush]::new($sparkColor)
    $star = [System.Drawing.PointF[]] @(
        [System.Drawing.PointF]::new(48,9), [System.Drawing.PointF]::new(51,16),
        [System.Drawing.PointF]::new(58,19), [System.Drawing.PointF]::new(51,22),
        [System.Drawing.PointF]::new(48,29), [System.Drawing.PointF]::new(45,22),
        [System.Drawing.PointF]::new(38,19), [System.Drawing.PointF]::new(45,16)
    )
    $graphics.FillPolygon($brush, $star)
    $result = [System.Drawing.Bitmap]::new($size, $size)
    $resizer = [System.Drawing.Graphics]::FromImage($result)
    $resizer.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $resizer.DrawImage($bitmap, 0, 0, $size, $size)
    $resizer.Dispose(); $graphics.Dispose(); $pen.Dispose(); $brush.Dispose(); $bitmap.Dispose()
    return ,$result
}
foreach ($size in @(180,192,512)) {
    $icon = New-BrandIcon $size $false
    if ($size -eq 180) { $name = 'apple-touch-icon.png' } else { $name = "icon-$size.png" }
    $icon.Save((Join-Path $assetDirectory $name), [System.Drawing.Imaging.ImageFormat]::Png)
    $icon.Dispose()
}
# ICO directory entries point to embedded PNGs, supported by modern browsers.
$images = foreach ($size in @(16,32,48)) {
    $icon = New-BrandIcon $size $true
    $stream = [System.IO.MemoryStream]::new()
    $icon.Save($stream, [System.Drawing.Imaging.ImageFormat]::Png)
    [PSCustomObject]@{ Size = $size; Data = $stream.ToArray() }
    $stream.Dispose(); $icon.Dispose()
}
$file = [System.IO.File]::Create((Join-Path $assetDirectory 'favicon.ico'))
$writer = [System.IO.BinaryWriter]::new($file)
try {
    $writer.Write([uint16]0); $writer.Write([uint16]1); $writer.Write([uint16]3)
    $offset = 6 + 16 * 3
    foreach ($entry in $images) {
        $writer.Write([byte]$entry.Size); $writer.Write([byte]$entry.Size)
        $writer.Write([byte]0); $writer.Write([byte]0)
        $writer.Write([uint16]1); $writer.Write([uint16]32)
        $writer.Write([uint32]$entry.Data.Length); $writer.Write([uint32]$offset)
        $offset += $entry.Data.Length
    }
    foreach ($entry in $images) { $writer.Write([byte[]]$entry.Data) }
} finally { $writer.Dispose(); $file.Dispose() }
