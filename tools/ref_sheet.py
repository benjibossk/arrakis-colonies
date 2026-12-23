"""Contact sheet of reference pictures, file name above each. Usage: python tools/ref_sheet.py out.jpg <columns> "folder/*.jpg" ..."""
import sys,glob,os
from PIL import Image,ImageDraw
out,cols,*fs=sys.argv[1:]
cols=int(cols);W,H=300,190
fs=[f for a in fs for f in sorted(glob.glob(a))]
im=Image.new('RGB',(cols*W,-(-len(fs)//cols)*(H+16)),(20,20,24));d=ImageDraw.Draw(im)
for i,f in enumerate(fs):
    p=Image.open(f).convert('RGB');p.thumbnail((W-4,H-4));x,y=i%cols*W,i//cols*(H+16)
    im.paste(p,(x+2,y+16));d.text((x+4,y+2),os.path.basename(f)[:-4],fill='white')
im.save(out,quality=85);print(out,len(fs),im.size)
