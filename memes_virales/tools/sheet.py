# Hace una hoja de contactos de PNGs: python3 tools/sheet.py out.png cols scale files...
import sys
from PIL import Image, ImageDraw
out=sys.argv[1]; cols=int(sys.argv[2]); scale=float(sys.argv[3]); files=sys.argv[4:]
ims=[Image.open(f).convert('RGB') for f in files]
w,h=ims[0].size; tw,th=int(w*scale),int(h*scale)
rows=(len(ims)+cols-1)//cols
sheet=Image.new('RGB',(tw*cols,th*rows),'black')
d=ImageDraw.Draw(sheet)
for i,(f,im) in enumerate(zip(files,ims)):
    x=(i%cols)*tw; y=(i//cols)*th
    sheet.paste(im.resize((tw,th),Image.LANCZOS),(x,y))
    lab=f.split('_')[-1].replace('.png','')
    d.rectangle([x,y,x+60,y+14],fill='black'); d.text((x+3,y+2),lab,fill='yellow')
sheet.save(out)
