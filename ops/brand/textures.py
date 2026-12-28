"""Concrete, painted walls, floor arrows, pillars, and the small tiles the stylesheets use. Everything is computed, no photographs.
usage: python3 textures.py   (needs: numpy, opencv, cairocffi, Pillow, and the font from fonts.py)"""
import os; HERE=os.path.dirname(os.path.abspath(__file__)); WORK=os.path.join(HERE,"work"); T=os.path.join(WORK,"tex","")
import numpy as np, cv2, cairocffi as cairo, math, os
os.makedirs(T,exist_ok=True); rng=np.random.default_rng(11)
def derau(h,w,beta,sx=1,sy=1,s=0):
    r=np.random.default_rng(100+s); f=np.fft.rfft2(r.standard_normal((h,w)).astype(np.float32)); fy=np.fft.fftfreq(h)[:,None]*h*sy; fx=np.fft.rfftfreq(w)[None,:]*w*sx; k=np.sqrt(fx*fx+fy*fy); k[0,0]=1; a=np.fft.irfft2(f/k**beta,s=(h,w)); a-=a.mean(); return (a/a.std()).astype(np.float32)
def beton(h,w,s=0):
    """abu-abu 0..1 dan ketinggian"""
    a=.60+.045*derau(h,w,1.7,s=s)+.022*derau(h,w,1.0,s=s+1)+.012*derau(h,w,.35,s=s+2); z=.5+.05*derau(h,w,1.2,s=s+3)
    a-=.05*np.clip(derau(h,w,1.5,sx=7,sy=.7,s=s+4)-.7,0,2.2)   # aliran air ke bawah
    r=np.random.default_rng(s+5); n=int(h*w/5200)
    pori=np.zeros((h,w),np.float32)
    for x,y,q in zip(r.integers(0,w,n),r.integers(0,h,n),r.random(n)**5*3.4+.6): cv2.circle(pori,(int(x),int(y)),int(round(q)),1,-1,cv2.LINE_AA)
    a-=.17*pori; z-=.35*pori; return a,z
def warna(a,rgb=(1.0,.975,.93)): return np.clip(a[...,None]*np.array(rgb,np.float32),0,1)
def teks(h,w,gambar):
    s=cairo.ImageSurface(cairo.FORMAT_A8,w,h); c=cairo.Context(s); gambar(c); s.flush(); return np.frombuffer(s.get_data(),np.uint8).reshape(h,s.get_stride())[:,:w].astype(np.float32)/255
def aus(h,w,s,kuat=1.0):
    """1 = cat utuh, 0 = terkelupas"""
    n=.62*derau(h,w,1.25,s=s)+.38*derau(h,w,.55,s=s+1); m=np.clip((2.05-kuat*.42-n)*3.2,0,1); g=derau(h,w,.9,sx=.4,sy=6,s=s+2); return m*np.clip((2.7-g)*2.5,0,1)
def simpan(n,im): cv2.imwrite(T+n,(np.clip(im[...,::-1] if im.ndim==3 else im,0,1)*255+.5).astype(np.uint8))
def huruf(c,t,x,y,h,fam='UGCat',lebar=None):
    c.select_font_face(fam); c.set_font_size(h/.7); e=c.text_extents(t); c.save(); c.translate(x,y)
    if lebar and e[2]>lebar: c.scale(lebar/e[2],1)
    c.move_to(-e[0]-e[2]/2,0); c.show_text(t); c.restore(); return e[2]
def panah(c,x,y,w,h):
    """panah ke bawah; (x,y) = ujung"""
    c.move_to(x,y); c.line_to(x-w/2,y-h*.42); c.line_to(x-w*.2,y-h*.42); c.line_to(x-w*.2,y-h); c.line_to(x+w*.2,y-h); c.line_to(x+w*.2,y-h*.42); c.line_to(x+w/2,y-h*.42); c.close_path(); c.fill()
LANTAI={'news':('NEWS','B1',(.74,.10,.045)),'bands':('BANDS','B2',(.015,.30,.17)),'radio':('RADIO','B3',(.035,.12,.52)),'charts':('CHARTS','B4',(.90,.56,.015)),'office':('OFFICE','B5',(.055,.052,.05))}
PUTIH=np.array((.93,.915,.86),np.float32)
def srgb(l): l=np.array(l,np.float32); return np.where(l<=.0031308,l*12.92,1.055*np.power(l,1/2.4)-.055)
def cat_dinding(kunci):
    kata,kode,k=LANTAI[kunci]; W,H=2048,960; a,z=beton(H,W,s=20+len(kata)); im=warna(a); K=srgb(k)
    m=aus(H,W,40+ord(kata[0]),.55); teksturcat=1+.05*derau(H,W,1.1,s=61)+.03*derau(H,W,.3,s=62)
    im=im*(1-m[...,None])+(K*teksturcat[...,None]*(a[...,None]*.35+.79))*m[...,None]
    def g(c): huruf(c,kata,W/2,H*.775,H*.56,lebar=W*.735)
    t=teks(H,W,g); u=t*aus(H,W,90+ord(kata[1]),1.0); im=im*(1-u[...,None])+(PUTIH*(a[...,None]*.30+.80))*u[...,None]
    simpan(f'dinding_{kunci}.png',im); simpan(f'dinding_{kunci}_z.png',np.clip(z*.8+.1*m+.06*u,0,1))
def cat_lantai(kunci):
    kata,kode,k=LANTAI[kunci]; W,H=2048,2048; a,z=beton(H,W,s=70); a=a*.52+.03*derau(H,W,1.6,s=71); im=warna(a,(1,.985,.96)); K=srgb(k)
    ret=np.zeros((H,W),np.float32); r=np.random.default_rng(8)
    for _ in range(5):
        x,y=r.integers(0,W),r.integers(0,H); d=r.random()*6.28
        for _ in range(420): d+=r.normal(0,.32); nx,ny=x+math.cos(d)*7,y+math.sin(d)*7; cv2.line(ret,(int(x),int(y)),(int(nx),int(ny)),1,1,cv2.LINE_AA); x,y=nx,ny
    im*=(1-.45*ret)[...,None]
    def g(c): panah(c,W/2,H*.78,W*.27,H*.50); c.rectangle(W*.115,0,W*.022,H); c.rectangle(W*.863,0,W*.022,H); c.fill()
    u=teks(H,W,g)*aus(H,W,130+ord(kata[0]),1.35); im=im*(1-u[...,None])+(PUTIH*.93*(a[...,None]*.5+.68))*u[...,None]
    simpan(f'lantai_{kunci}.png',im); simpan('lantai_z.png',z)
def cat_tiang(kunci):
    kata,kode,k=LANTAI[kunci]; W,H=512,2816; a,z=beton(H,W,s=33); im=warna(a); K=srgb(k); y0=int(H*.40); m=aus(H,W,150+ord(kata[0]),.8); m[:y0]=0
    im=im*(1-m[...,None])+(K*(a[...,None]*.35+.79))*m[...,None]
    t=teks(H,W,lambda c: huruf(c,kode,W/2,H*.40+W*.78,W*.52,lebar=W*.80)); u=t*aus(H,W,170,.8); im=im*(1-u[...,None])+(PUTIH*(a[...,None]*.3+.8))*u[...,None]
    simpan(f'tiang_{kunci}.png',im)
# the wall of the share picture: two lines instead of one word
LANTAI['merek']=('UNDERGROUND','B1',(.74,.10,.045)); asli=huruf
def huruf(c,t,x,y,h,fam='UGCat',lebar=None):
    if t!='UNDERGROUND': return asli(c,t,x,y,h,fam,lebar)
    W,H=2048,960; asli(c,'UNDER',W/2,H*.455,H*.335,lebar=W*.60); asli(c,'GROUND',W/2,H*.865,H*.335,lebar=W*.66)
def koran():
    import random
    random.seed(4); W,H=720,520; s=cairo.ImageSurface(cairo.FORMAT_RGB24,W,H); c=cairo.Context(s); c.set_source_rgb(.70,.665,.58); c.paint()
    c.set_source_rgb(.09,.085,.08); c.select_font_face('UGCat'); c.set_font_size(98); c.move_to(26,92); c.show_text('UNDERGROUND'); c.rectangle(26,108,W-52,4); c.fill()
    c.rectangle(26,126,330,190); c.fill(); c.set_source_rgb(.55,.52,.46); c.arc(190,232,62,0,7); c.fill()
    c.set_source_rgb(.12,.115,.11)
    for i in range(3): c.rectangle(372,130+i*36,random.randint(250,318),24); c.fill()
    for k in range(4):
        x=26+k*172
        for i in range(22):
            y=(334 if k<2 else 250)+i*8.4
            if y<H-18: c.rectangle(x,y,random.choice((150,150,146,120)),3.4); c.fill()
    s.write_to_png(T+'koran.png')
    # kain kisi amplifier
    a=np.zeros((256,256,3),np.uint8); a[:]=22
    for i in range(0,256,8): cv2.line(a,(i,0),(i,255),(44,44,46),2); cv2.line(a,(0,i),(255,i),(36,36,38),2)
    cv2.imwrite(T+'kisi.png',a)
def ubin_web():
    from PIL import Image
    def simpan_web(n,a,q): Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(os.path.join(HERE,'..','..','assets','floors',n),'WEBP',quality=q,method=6)
    # dinding beton: ubin 1024 (512 css) tanpa sambungan
    a,z=beton(1024,1024,s=301); a=(a-.60)*.72+.585; gx=cv2.Sobel(cv2.GaussianBlur(z,(0,0),.8),cv2.CV_32F,0,1,ksize=3); a=a-gx*.05; simpan_web('concrete.webp',warna(a,(1,.982,.945)),58)
    # baja sikat: garis halus mendatar
    h,w=192,768; g=.5*derau(h,w,.1,sx=26,sy=.6,s=5)+.6*derau(h,w,.7,sx=40,sy=1.2,s=6); b=.705+.030*g; simpan_web('steel.webp',warna(b,(.985,.995,1)),66)
    # pelat bordes
    h=w=128; p=np.full((h,w),.40,np.float32); m=np.zeros((h,w),np.float32)
    def wajik(cx,cy,sd):
        for ox in(-w,0,w):
            for oy in(-h,0,h): cv2.ellipse(m,(int(cx+ox),int(cy+oy)),(27,6),sd,0,360,1,-1,cv2.LINE_AA)
    wajik(32,32,45); wajik(96,32,-45); wajik(32,96,-45); wajik(96,96,45)
    t=cv2.GaussianBlur(np.pad(m,32,mode='wrap'),(0,0),2.2)[32:-32,32:-32]; gy=np.roll(t,2,0)-np.roll(t,-2,0); gx=np.roll(t,2,1)-np.roll(t,-2,1); p=p+.13*t-.62*gy-.16*gx+.03*derau(h,w,.4,s=9); simpan_web('tread.webp',warna(p,(.98,.99,1)),70)
if __name__=='__main__':
    a,z=beton(2048,2048,s=1); b=warna(a); 
    for i in range(1,4): b[i*512-2:i*512+2]*=.72                              # sambungan papan
    for y in range(256,2048,512):
        for x in range(256,2048,512): cv2.circle(b,(x,y),15,(.30,.29,.27),-1,cv2.LINE_AA); cv2.circle(b,(x,y),19,(.47,.46,.43),2,cv2.LINE_AA); cv2.circle(z,(x,y),15,0,-1,cv2.LINE_AA)
    simpan('beton.png',b); simpan('beton_z.png',z)
    for k in LANTAI: cat_dinding(k); cat_lantai(k); cat_tiang(k)
    koran(); ubin_web()
