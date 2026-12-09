$ErrorActionPreference='Stop'
$env:Path=[Environment]::GetEnvironmentVariable('Path','Machine')+';'+[Environment]::GetEnvironmentVariable('Path','User')
$projectRoot=Split-Path $PSScriptRoot -Parent
Push-Location $projectRoot
try {
 & python "$PSScriptRoot/prepare-vigio-playa-v2.py"
 if($LASTEXITCODE){throw 'Artwork preparation failed'}
 $a='output/vigio_playa_v2'
 New-Item -ItemType Directory -Force "$a/render" | Out-Null
 $clips=Get-Content "$a/render-manifest.json" -Raw | ConvertFrom-Json
 foreach($c in $clips){
   $inputFile=Join-Path $a $c.file
   $args=@('-hide_banner','-loglevel','error','-y','-ss',"$($c.start)",'-i',$inputFile)
   $base="[0:v]crop=$($c.crop),scale=1080:1920:flags=lanczos,setsar=1,fps=30,eq=contrast=1.025:saturation=0.96:brightness=0.005,tpad=stop_mode=clone:stop_duration=10,trim=duration=$($c.duration),setpts=PTS-STARTPTS,format=yuv420p[b]"
   if($c.scene -eq 3){
     $args+=@('-loop','1','-framerate','30','-i',"$a/art/scene3-text.png",'-loop','1','-framerate','30','-i',"$a/art/scene3-loading.png",'-loop','1','-framerate','30','-i',"$a/art/scene3-phone.png")
     $f="$base;[b][1:v]overlay=0:0:format=auto[x];[x][2:v]overlay=0:0:enable='lt(t,1.2)'[y];[3:v]format=rgba,fade=t=in:st=1.15:d=0.3:alpha=1[p];[y][p]overlay=0:0:format=auto,format=yuv420p[out]"
   }else{
     $args+=@('-loop','1','-framerate','30','-i',"$a/art/scene$($c.scene).png")
     $f="$base;[b][1:v]overlay=0:0:format=auto,format=yuv420p[out]"
   }
   $args+=@('-filter_complex_threads','1','-filter_complex',$f,'-map','[out]','-t',"$($c.duration)",'-an','-c:v','libx264','-threads','4','-preset','fast','-crf','19','-pix_fmt','yuv420p',"$a/render/scene$($c.scene).mp4")
   & ffmpeg @args
   if($LASTEXITCODE){throw "Scene $($c.scene) failed"}
   Write-Host "V2 scene $($c.scene) rendered"
 }
 $f='[0:v]settb=AVTB[a];[1:v]settb=AVTB[b];[2:v]settb=AVTB[c];[3:v]settb=AVTB[d];[a][b]xfade=transition=fade:duration=0.3:offset=6[ab];[ab][c]xfade=transition=fade:duration=0.3:offset=12[abc];[abc][d]xfade=transition=fade:duration=0.3:offset=20,format=yuv420p[v]'
 $out='output/vigio_playa_real_v2.mp4'
 & ffmpeg -hide_banner -loglevel error -y -i "$a/render/scene1.mp4" -i "$a/render/scene2.mp4" -i "$a/render/scene3.mp4" -i "$a/render/scene4.mp4" -i "$a/audio/mezcla-previa.wav" -filter_complex_threads 1 -filter_complex $f -map '[v]' -map '4:a' -t 28 -r 30 -c:v libx264 -threads 4 -preset fast -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart -metadata 'title=Vigio - Siempre de vuelta a casa' -metadata 'comment=B-Roll by Videezy.com. Piano: Touching Moments One - Pulse, Kevin MacLeod (incompetech.com), CC BY 4.0 https://creativecommons.org/licenses/by/4.0/. Stock montage; fictional profile.' $out
 if($LASTEXITCODE){throw 'V2 final assembly failed'}
 & ffmpeg -v error -i $out -f null -
 if($LASTEXITCODE){throw 'Output decode failed'}
 $probe=& ffprobe -v error -show_streams -show_format -of json $out | ConvertFrom-Json
 $v=$probe.streams | Where-Object codec_type -eq video
 if($v.width -ne 1080 -or $v.height -ne 1920 -or [math]::Abs([double]$probe.format.duration-28) -gt 0.1){throw 'Output verification failed'}
 if(!($probe.streams | Where-Object codec_type -eq audio)){throw 'Audio stream missing'}
 $probe | ConvertTo-Json -Depth 10 | Set-Content "$a/final-verification.json" -Encoding UTF8
 Write-Host "OK: $out - 1080x1920, 30fps, 28s with audio"
} finally {Pop-Location}
