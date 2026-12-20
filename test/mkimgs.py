from PIL import Image, ImageDraw, ImageFont
import os
os.makedirs('/tmp/e2e/imgs', exist_ok=True)
F=ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-SemiBold.otf',40)
S=ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Regular.otf',28)
items=[('L1','Lectura',(255,255,255)),('L2','Estudio',(244,244,242)),('E1','Estudio con filtros',(255,255,255))]
for code,t,bg in items:
    im=Image.new('RGB',(780,1560),bg); d=ImageDraw.Draw(im)
    d.rectangle((0,0,780,120),fill=(26,127,55)); d.text((40,36),t,font=F,fill='white')
    for i in range(8):
        d.rounded_rectangle((40,180+i*150,740,290+i*150),radius=20,fill=(255,255,255),outline=(220,220,215),width=3)
        d.text((70,215+i*150),f'{t} · fila {i+1}',font=S,fill=(30,30,30))
    im.save(f'/tmp/e2e/imgs/{code} {t}.png')
im2=Image.open('/tmp/e2e/imgs/L2 Estudio.png'); d=ImageDraw.Draw(im2); d.rectangle((40,1400,740,1500),fill=(200,40,40)); im2.save('/tmp/e2e/imgs/L2_cambiada.png')
print(os.listdir('/tmp/e2e/imgs'))
