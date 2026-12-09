"""Build local advertising artwork. Uses only demo data and existing brand assets."""
from pathlib import Path
import copy, json, csv, subprocess, xml.etree.ElementTree as ET
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
A = ROOT / 'output/vigio_playa_assets'
A.mkdir(parents=True, exist_ok=True)
ART = A / 'art'; ART.mkdir(exist_ok=True)
NS = 'http://www.w3.org/2000/svg'
source = Path.home() / 'Desktop/ProductosVigios/VIGIO_5_modelos_finales/01_SVG_CAPAS/VIGIO_01_negra_lisa_capas.svg'
if source.exists():
    root = ET.parse(source).getroot()
    group = next(g for g in root.iter() if g.get('id') == '02_PRINT_ARTWORK')
    svg = ET.Element('{' + NS + '}svg', {'viewBox':'515 78 210 53', 'width':'840', 'height':'212'})
    svg.append(copy.deepcopy(list(group)[0]))
    ET.ElementTree(svg).write(ART / 'logo.svg', encoding='utf-8', xml_declaration=True)
subprocess.run(['inkscape', str(ART/'logo.svg'), '--export-type=png', '--export-width=840', '--export-filename='+str(ART/'logo.png')], check=True)
subprocess.run(['magick', str(A/'ui/screenshot-0.png'), '-crop','316x686+610+50','+repage',str(ART/'screen.png')], check=True)
subprocess.run(['magick',str(ROOT/'public/images/vigio-pulsera-nfc-producto.webp'),'-resize','880x',str(ART/'bracelet.png')],check=True)

W,H=1080,1920
def font(n, bold=True):
    return ImageFont.truetype('C:/Windows/Fonts/'+('arialbd.ttf' if bold else 'arial.ttf'),n)
def text(im, lines, y, size=68, color='white', gap=18):
    d=ImageDraw.Draw(im); f=font(size)
    for line in lines:
        box=d.textbbox((0,0),line,font=f); width=box[2]-box[0]
        d.text(((W-width)//2,y),line,font=f,fill=color,stroke_width=1,stroke_fill=(0,0,0,80))
        y+=size+gap
def base(step):
    im=Image.new('RGBA',(W,H)); d=ImageDraw.Draw(im)
    for y in range(H):
        alpha=int(195*max(0,(y-1000)/920))
        if y<300: alpha=int(95*(1-y/300))
        d.line((0,y,W,y),fill=(5,15,23,alpha))
    d.rounded_rectangle((68,94,302,164),radius=35,fill=(9,22,30,160))
    d.text((92,111),'VIGIO / '+step,font=font(25),fill='white')
    return im

im=base('01'); text(im,['Un segundo de','descuido en la playa…'],1400,66)
ImageDraw.Draw(im).rounded_rectangle((474,1364,606,1370),radius=3,fill='#ff5a2e')
im.save(ART/'scene1.png')
im=base('02');
bracelet=Image.open(ART/'bracelet.png').convert('RGBA')
panel=Image.new('RGBA',(940,338),(0,0,0,0)); pd=ImageDraw.Draw(panel)
pd.rounded_rectangle((0,0,940,338),radius=45,fill=(12,23,32,230))
panel.alpha_composite(bracelet,(30,8)); im.alpha_composite(panel,(70,1110))
text(im,['Pero lleva su','pulsera Vigio.'],1480,70)
text(im,['NFC + QR · Sin apps ni baterías'],1695,32)
im.save(ART/'scene2.png')

phone=Image.new('RGBA',(620,1320),(0,0,0,0)); d=ImageDraw.Draw(phone)
d.rounded_rectangle((12,8,608,1310),radius=72,fill='#080b10',outline='#637684',width=4)
screen=Image.open(ART/'screen.png').convert('RGBA').resize((552,1198),Image.Resampling.LANCZOS)
mask=Image.new('L',screen.size); ImageDraw.Draw(mask).rounded_rectangle((0,0,551,1197),radius=42,fill=255)
screen.putalpha(mask);phone.alpha_composite(screen,(34,63))
d=ImageDraw.Draw(phone);d.rounded_rectangle((230,24,390,42),radius=9,fill='#28333e')
phone.save(ART/'phone.png')
im=base('03');
ImageDraw.Draw(im).rectangle((0,0,W,H),fill=(5,15,23,65))
im.alpha_composite(phone,(230,200))
text(im,['Sin apps. Sin batería.'],1540,60)
text(im,['Datos de contacto','al instante.'],1632,58)
im.save(ART/'scene3.png')

im=base('04');text(im,['Tranquilidad para ti,','seguridad para ellos.'],1240,64)
logo=Image.open(ART/'logo.png').convert('RGBA');logo.thumbnail((510,150))
im.alpha_composite(logo,((W-logo.width)//2,1450))
d=ImageDraw.Draw(im);d.rounded_rectangle((190,1625,890,1739),radius=57,fill='#ff5a2e')
text(im,['Conoce Vigio en vigio.cl'],1660,43)
text(im,['Siempre de vuelta a casa'],1800,27)
im.save(ART/'scene4.png')

clips=[
 {'scene':1,'id':'3327104','author':'Taryn Elliott','title':'Mother helping her son on the beach','start':0,'duration':6.3,'crop':'608:1080:656:0','page':'https://www.pexels.com/video/3327104/'},
 {'scene':2,'id':'3327105','author':'Taryn Elliott','title':'Mother and child by the water','start':6,'duration':6.3,'crop':'608:1080:840:0','page':'https://www.pexels.com/video/3327105/'},
 {'scene':3,'id':'8045813','author':'Vlada Karpovich','title':'Person taking picture of a beautiful view','start':2,'duration':8.3,'crop':'1080:1920:0:0','page':'https://www.pexels.com/video/person-taking-picture-of-a-beautiful-view-8045813/'},
 {'scene':4,'id':'3327090','author':'Taryn Elliott','title':'A mother kissing her toddler son while carrying him on her arms','start':7,'duration':8,'crop':'608:1080:800:0','page':'https://www.pexels.com/video/a-mother-kissing-her-toddler-son-while-carrying-him-on-her-arms-3327090/'}
]
for c in clips:
    ident=c['id'];fmt='hd_1080_1920_25fps' if ident=='8045813' else 'hd_1920_1080_24fps'
    c['url']=f'https://videos.pexels.com/video-files/{ident}/{ident}-{fmt}.mp4'
    c['file']=f'pexels-{ident}.mp4';c['license']='https://www.pexels.com/license/'
(A/'manifest.json').write_text(json.dumps(clips,indent=2),encoding='utf-8')
with (A/'fuentes.csv').open('w',encoding='utf-8-sig',newline='') as f:
    writer=csv.DictWriter(f,fieldnames=list(clips[0]));writer.writeheader();writer.writerows(clips)
print('Prepared four scene overlays, real UI capture, brand logo and source manifest.')
