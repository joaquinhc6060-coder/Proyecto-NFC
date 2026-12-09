"""Artwork for the second version. Never uses frames from the WhatsApp reference."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import shutil, subprocess, json

R=Path(__file__).resolve().parents[1]
A=R/'output/vigio_playa_v2'; ART=A/'art'; ART.mkdir(exist_ok=True)
OLD=R/'output/vigio_playa_assets/art'
for n in ['scene1.png','scene2.png','scene4.png','logo.svg','bracelet.png']:
    shutil.copy2(OLD/n,ART/n)
subprocess.run(['inkscape',str(ART/'logo.svg'),'--export-type=png','--export-width=840','--export-filename='+str(ART/'logo.png')],check=True)
subprocess.run(['magick',str(A/'ui/screenshot-0.png'),'-crop','316x682+610+25','+repage',str(ART/'screen.png')],check=True)
def font(size,bold=True):return ImageFont.truetype('C:/Windows/Fonts/'+('arialbd.ttf' if bold else 'arial.ttf'),size)
def txt(im,lines,y,size):
    d=ImageDraw.Draw(im);f=font(size)
    for line in lines:
        box=d.textbbox((0,0),line,font=f);d.text(((1080-(box[2]-box[0]))/2,y),line,font=f,fill='white',stroke_width=1,stroke_fill=(0,0,0,90));y+=size+18
text=Image.new('RGBA',(1080,1920));d=ImageDraw.Draw(text)
for y in range(1920):d.line((0,y,1080,y),fill=(5,15,23,int(60+160*max(0,(y-1200)/720))))
txt(text,['Sin apps. Sin batería.'],1540,60);txt(text,['Datos de contacto','al instante.'],1632,58)
text.save(ART/'scene3-text.png')
phone=Image.new('RGBA',(620,1320));d=ImageDraw.Draw(phone)
d.rounded_rectangle((12,8,608,1310),radius=72,fill='#080b10',outline='#637684',width=4)
screen=Image.open(ART/'screen.png').convert('RGBA').resize((552,1192),Image.Resampling.LANCZOS)
mask=Image.new('L',screen.size);ImageDraw.Draw(mask).rounded_rectangle((0,0,551,1191),radius=42,fill=255);screen.putalpha(mask);phone.alpha_composite(screen,(34,66))
d=ImageDraw.Draw(phone);d.rounded_rectangle((230,24,390,42),radius=9,fill='#28333e')
canvas=Image.new('RGBA',(1080,1920));canvas.alpha_composite(phone,(230,200));canvas.save(ART/'scene3-phone.png')
load=Image.new('RGBA',(1080,1920));d=ImageDraw.Draw(load)
d.rounded_rectangle((190,560,890,920),radius=48,fill=(9,15,22,238),outline='#617786',width=2)
d.ellipse((510,618,570,678),outline='#ff5a2e',width=6)
txt(load,['Abriendo ficha Vigio…'],735,44);load.save(ART/'scene3-loading.png')
# Required attribution stays inside the exported video as well as the source list.
for n in [1,2,4]:
    im=Image.open(ART/f'scene{n}.png').convert('RGBA')
    if n==1:
        ImageDraw.Draw(im).text((70,1820),'B-Roll by Videezy.com',font=font(24,False),fill='white')
    if n==4:
        # A compact credit line, clear of the call to action.
        ImageDraw.Draw(im).text((70,1870),'Piano: Kevin MacLeod · CC BY 4.0',font=font(23,False),fill='white')
    im.save(ART/f'scene{n}.png')
clips=[
 {'scene':1,'file':'stock/videezy-36030.mov','start':0,'duration':6.3,'crop':'1216:2160:1312:0','page':'https://www.videezy.com/people/36030-close-up-of-a-crying-boys-face','author':'Johnstocker','license':'Videezy Standard License, attribution required'},
 {'scene':2,'file':'stock/pexels-7714222.mp4','start':1,'duration':6.3,'crop':'1080:1920:0:0','page':'https://www.pexels.com/video/police-officer-talking-to-a-boy-7714222/','author':'Kindel Media','license':'Pexels License'},
 {'scene':3,'file':'stock/pexels-5226464.mp4','start':0,'duration':8.3,'crop':'608:1080:656:0','page':'https://www.pexels.com/video/a-person-scanning-a-qr-code-5226464/','author':'Gunjee Nyam','license':'Pexels License'},
 {'scene':4,'file':'../vigio_playa_assets/stock/pexels-3327090.mp4','start':7,'duration':8,'crop':'608:1080:800:0','page':'https://www.pexels.com/video/a-mother-kissing-her-toddler-son-while-carrying-him-on-her-arms-3327090/','author':'Taryn Elliott','license':'Pexels License'},
]
(A/'render-manifest.json').write_text(json.dumps(clips,indent=2),encoding='utf-8')
print('V2 artwork prepared without any WhatsApp reference footage.')
