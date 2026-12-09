$ErrorActionPreference='Stop'
$projectRoot=Split-Path $PSScriptRoot -Parent
Push-Location $projectRoot
try {
 $a='output/vigio_playa_v2/audio'
 $filter='[0:a]loudnorm=I=-16:TP=-2:LRA=7,adelay=500|500[v0];[1:a]loudnorm=I=-16:TP=-2:LRA=7,adelay=6500|6500[v1];[2:a]loudnorm=I=-16:TP=-2:LRA=7,adelay=12500|12500[v2];[3:a]loudnorm=I=-16:TP=-2:LRA=7,adelay=20400|20400[v3];[v0][v1][v2][v3]amix=inputs=4:normalize=0,apad,atrim=0:28,asplit=2[voice][sc];[4:a]loudnorm=I=-16:TP=-2:LRA=7,volume=-20dB,afade=t=in:d=1,afade=t=out:st=26:d=2[music];[music][sc]sidechaincompress=threshold=0.02:ratio=4:attack=30:release=400[duck];[voice][duck][5:a]amix=inputs=3:normalize=0,alimiter=limit=0.89,loudnorm=I=-16:TP=-1.5:LRA=8[a]'
 & ffmpeg -hide_banner -v error -y -i "$a/voz-1.mp3" -i "$a/voz-2.mp3" -i "$a/voz-3.mp3" -i "$a/voz-4.mp3" -i "$a/piano-kevin-macleod.mp3" -i "$a/sfx.wav" -filter_complex $filter -map '[a]' -t 28 -ar 48000 -ac 2 "$a/mezcla-previa.wav"
 if($LASTEXITCODE){throw 'Audio preview failed'}
 Write-Host 'Audio preview prepared. Final MP4 not rendered.'
} finally {Pop-Location}
