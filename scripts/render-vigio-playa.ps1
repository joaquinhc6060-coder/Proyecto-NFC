param([switch]$PrepareAssets)
$ErrorActionPreference = 'Stop'
$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine')+';'+[Environment]::GetEnvironmentVariable('Path','User')
$projectRoot = Split-Path $PSScriptRoot -Parent
Push-Location $projectRoot
try {
  foreach ($tool in @('ffmpeg','ffprobe','magick','inkscape','python')) { if (!(Get-Command $tool -ErrorAction SilentlyContinue)) { throw "Missing CLI: $tool" } }
  $assets = Join-Path $projectRoot 'output/vigio_playa_assets'
  if ($PrepareAssets -or !(Test-Path "$assets/art/scene4.png")) {
    & python "$PSScriptRoot/prepare-vigio-playa.py"
    if ($LASTEXITCODE) { throw 'Artwork preparation failed' }
  }
  $clips = Get-Content "$assets/manifest.json" -Raw | ConvertFrom-Json
  $ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36'
  New-Item -ItemType Directory -Force "$assets/stock","$assets/render" | Out-Null
  foreach ($clip in $clips) {
    $inputFile = "$assets/stock/$($clip.file)"
    if (!(Test-Path $inputFile)) { Invoke-WebRequest -Uri $clip.url -UserAgent $ua -OutFile $inputFile -UseBasicParsing }
    $filter = "crop=$($clip.crop),scale=1080:1920:flags=lanczos,setsar=1,fps=30,eq=contrast=1.025:saturation=0.96:brightness=0.005,format=yuv420p,setpts=PTS-STARTPTS[v];[v][1:v]overlay=0:0:format=auto,format=yuv420p[out]"
    $segment = "$assets/render/scene$($clip.scene).mp4"
    & ffmpeg -hide_banner -loglevel error -y -ss $clip.start -i $inputFile -loop 1 -framerate 30 -i "$assets/art/scene$($clip.scene).png" -filter_complex_threads 1 -filter_complex $filter -map '[out]' -t $clip.duration -an -c:v libx264 -threads 4 -preset fast -crf 19 -pix_fmt yuv420p $segment
    if ($LASTEXITCODE) { throw "Scene $($clip.scene) failed" }
    Write-Host "Scene $($clip.scene) rendered"
  }
  $finalFile = Join-Path $projectRoot 'output/vigio_playa_real.mp4'
  $filters = '[0:v]settb=AVTB[a];[1:v]settb=AVTB[b];[2:v]settb=AVTB[c];[3:v]settb=AVTB[d];[a][b]xfade=transition=fade:duration=0.3:offset=6[ab];[ab][c]xfade=transition=fade:duration=0.3:offset=12[abc];[abc][d]xfade=transition=fade:duration=0.3:offset=20,format=yuv420p[v]'
  & ffmpeg -hide_banner -loglevel error -y -i "$assets/render/scene1.mp4" -i "$assets/render/scene2.mp4" -i "$assets/render/scene3.mp4" -i "$assets/render/scene4.mp4" -f lavfi -i 'anullsrc=r=48000:cl=stereo' -filter_complex_threads 1 -filter_complex $filters -map '[v]' -map '4:a' -t 28 -r 30 -c:v libx264 -threads 4 -preset fast -crf 20 -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart -metadata 'title=Vigio - Siempre de vuelta a casa' $finalFile
  if ($LASTEXITCODE) { throw 'Final assembly failed' }
  $probe = & ffprobe -v error -show_streams -show_format -of json $finalFile | ConvertFrom-Json
  $video = $probe.streams | Where-Object codec_type -eq video
  if ($video.width -ne 1080 -or $video.height -ne 1920 -or [math]::Abs([double]$probe.format.duration-28) -gt 0.1) { throw 'Output geometry or duration check failed' }
  & ffmpeg -v error -i $finalFile -f null -
  if ($LASTEXITCODE) { throw 'Output decode check failed' }
  $probe | ConvertTo-Json -Depth 10 | Set-Content "$assets/verification.json" -Encoding UTF8
  Write-Host "OK: $finalFile (1080x1920, 30fps, 28s)"
} finally { Pop-Location }
