"""Prepare narration stems; does not render or overwrite the final video."""
import asyncio, json
from pathlib import Path
import edge_tts

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'output/vigio_playa_v2/audio'
OUT.mkdir(parents=True,exist_ok=True)
LINES=[
 (0.5,'Un segundo de descuido en la playa…'),
 (6.5,'Pero lleva su pulsera Vigio.'),
 (12.5,'Sin apps. Sin batería. Datos de contacto al instante.'),
 (20.4,'Tranquilidad para ti, seguridad para ellos. Conoce Vigio en vigio punto ce ele.'),
]
async def main():
 for i,(start,line) in enumerate(LINES,1):
  await edge_tts.Communicate(line,'es-CL-CatalinaNeural',rate='-5%',pitch='-2Hz').save(str(OUT/f'voz-{i}.mp3'))
  print(f'Narration {i} prepared',flush=True)
 (OUT/'narration.json').write_text(json.dumps([{'file':f'voz-{i}.mp3','start':t,'text':s} for i,(t,s) in enumerate(LINES,1)],ensure_ascii=False,indent=2),encoding='utf-8')
if __name__=='__main__': asyncio.run(main())
