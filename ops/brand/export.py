"""Writes the pictures of the site from the renders in work/: floors, buttons, icons, share picture.
usage: python3 export.py   (needs: numpy, opencv, Pillow)"""
import os; HERE=os.path.dirname(os.path.abspath(__file__)); WORK=os.path.join(HERE,"work"); T=os.path.join(WORK,"tex","")
import cv2, numpy as np
A=os.path.join(HERE,'..','..','assets',''); O=A+'floors/'
for k in ('news','bands','radio','charts','office'):
    for pc in (0,1):
        for g in (0,1):
            b=cv2.imread(os.path.join(WORK,f"{k}{'-wide' if pc else ''}{'-dim' if g else ''}.png"))
            if g: b=cv2.resize(b,(560,449) if not pc else (900,450),interpolation=cv2.INTER_AREA)
            cv2.imwrite(O+f"{k}{'-wide' if pc else ''}{'-dim' if g else ''}.webp",b,[cv2.IMWRITE_WEBP_QUALITY,66 if g else 80])
rows=[np.hstack([cv2.imread(os.path.join(WORK,f'btn-{k}-{s}.png'),cv2.IMREAD_UNCHANGED) for k in ('news','bands','radio','charts','menu')]) for s in ('mati','nyala')]
cv2.imwrite(O+'panel.webp',np.vstack(rows),[cv2.IMWRITE_WEBP_QUALITY,86])
Image=__import__('PIL.Image',fromlist=['Image']); Image.open(os.path.join(WORK,'og.png')).convert('RGB').quantize(180).save(A+'og.png')
# ---- icons: the mark as a button on brushed steel, and the flat one for browser tabs
r=np.random.default_rng(5); N=1024
t=cv2.imread(os.path.join(WORK,'merek.png'),cv2.IMREAD_UNCHANGED).astype(np.float32)/255; a=t[...,3:]; b=t[...,:3]
# warna sedikit lebih pekat
h=cv2.cvtColor(b,cv2.COLOR_BGR2HSV); h[...,1]=np.clip(h[...,1]*1.18,0,1); b=np.clip(cv2.cvtColor(h,cv2.COLOR_HSV2BGR),0,1); b=np.clip((b-.5)*1.10+.49,0,1)
def baja():
    n=r.normal(0,1,(N,N*2)).astype(np.float32); n=cv2.GaussianBlur(n,(0,0),sigmaX=60,sigmaY=.6); n=n[:,N//2:N//2+N]; n/=n.std()
    y=np.linspace(0,1,N,dtype=np.float32)[:,None]; g=.75-.20*y+.05*np.exp(-((y-.06)/.05)**2); im=np.clip(g+.015*n,0,1); im=np.repeat(im[...,None],3,2)*np.array([1.005,1.0,.985],np.float32); return im
def susun(besar):
    im=baja(); d=int(N*besar/.86); q=cv2.resize(np.dstack([b*a,a]),(d,d),interpolation=cv2.INTER_AREA); o=(N-d)//2
    kan=np.zeros((N,N,4),np.float32); y0=max(0,o); s0=max(0,-o); L=min(N,d); kan[y0:y0+L,y0:y0+L]=q[s0:s0+L,s0:s0+L]
    sh=cv2.GaussianBlur(np.roll(kan[...,3],int(N*.022),0),(0,0),N*.026)*.62; im=im*(1-sh[...,None]); return np.clip(im*(1-kan[...,3:])+kan[...,:3],0,1)
from PIL import Image
def simpan(n,im,u): Image.fromarray((cv2.resize(im,(u,u),interpolation=cv2.INTER_AREA)[...,::-1]*255+.5).astype(np.uint8)).quantize(224,dither=Image.Dither.FLOYDSTEINBERG).save(A+n)
x=susun(.90); simpan('icon-512.png',x,512); simpan('icon-192.png',x,192); simpan('apple-touch-icon.png',x,180); m=susun(.70); simpan('icon-maskable-512.png',m,512)
open(A+'favicon.svg','w').write('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#e9ebeb"/><stop offset=".5" stop-color="#8d9092"/><stop offset="1" stop-color="#55585a"/></linearGradient><linearGradient id="b" x2="0" y2="1"><stop stop-color="#e05a3a"/><stop offset=".55" stop-color="#c8371a"/><stop offset="1" stop-color="#a92a10"/></linearGradient></defs><circle cx="32" cy="32" r="32" fill="url(#a)"/><circle cx="32" cy="32" r="27.500" fill="#0c0c0b"/><circle cx="32" cy="32" r="25.500" fill="url(#b)"/><g fill="#f4f1e8" transform="translate(13.400 13.200) scale(1.55)"><path d="M3 2H7V13A5 5 0 0 0 17 13V2H21V13A9 9 0 0 1 3 13z"/><path d="M10.300 2H13.700V8.600H15.900L12 14.200 8.100 8.600H10.300z"/></g></svg>
''')
