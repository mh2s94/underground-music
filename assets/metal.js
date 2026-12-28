// UNDERGROUND: liquid metal (docs/DESIGN.md). One piece of chrome that flows from one shape into another.
// Plain WebGL, no library: every pixel walks along a ray until it meets the metal, then looks at what the metal
// reflects: a dark studio with a horizon, one big lamp above and one strip of light at the right.
// const m = Metal(canvas); m.st.a = m.SHAPES.radio; m.draw();
window.Metal = function (canvas, options) {
  "use strict";
  const opt = options || {};
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: !!opt.keep });
  if (!gl) return null;
  const SHAPES = Object.freeze({ drop: 0, news: 1, bands: 2, radio: 3, charts: 4, menu: 5, search: 6, person: 7, cross: 8 });
  const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  // R size in pixels · T time · M how far shape AB.x has become AB.y · W wobble · L loudness of the song
  // V how it is turned · O.xy where it is, O.z 1/size · C colour of the metal
  const FRAGMENT = `precision highp float;
uniform vec2 R;uniform float T,M,W,L;uniform vec2 AB;uniform vec3 V,C;uniform vec4 O;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
float rod(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-r;}
float letter(vec3 p){float x=abs(p.x),c=.56,r=.285;float a=p.y<-.12?length(vec2(length(vec2(x,p.y+.12))-c,p.z))-r:length(vec2(x-c,p.z))-r;
  float top=p.y-.86;vec2 w=vec2(a+.16,top+.16);return p.y<-.12?a:min(max(w.x,w.y),0.)+length(max(w,0.))-.16;}
float pick(vec3 p){p.y+=.08;
  float a=length(vec2(abs(p.x)+.62,p.y-.50))-1.44;float b=length(p.xy-vec2(0.,-1.06))-1.84;float d=-smin(-a,-b,.5);
  float z=length(vec3(p.x*.62,p.y*.62-.05,abs(p.z)+1.62))-1.86;float k=.20;float h=max(k-abs(d-z),0.)/k;return max(d,z)+h*h*k*.25;}
float rings(vec3 p){float l=L;p.yz=rot(1.02)*p.yz;float b=length(p-vec3(0.,.04+l*.10,0.))-.25-l*.05;
  float d=length(vec2(length(p.xz)-.58-l*.035,p.y-.03*sin(T*2.)))-.115-l*.02;float e=length(vec2(length(p.xz)-.98-l*.06,p.y+.02*sin(T*2.)))-.095;return min(min(b,d),e);}
float bars(vec3 p){float d=9.;for(int i=0;i<3;i++){float f=float(i);float h=(.36+.29*f)+.05*sin(T*1.7+f*1.9)+L*.22*abs(sin(T*6.+f*2.));float x=-.70+.70*f;
  vec3 q=p-vec3(x,-.88+h,0.);vec3 w=abs(q)-vec3(.04,h-.19,.04);d=min(d,length(max(w,0.))+min(max(w.x,max(w.y,w.z)),0.)-.185);}return d;}
float lines(vec3 p){float d=9.;for(int i=0;i<3;i++){float y=.62-.62*float(i);d=min(d,rod(p,vec3(-.74,y,0.),vec3(.74,y,0.),.185));}return d;}
float glass(vec3 p){vec3 q=p-vec3(-.20,.20,0.);float d=length(vec2(length(q.xy)-.55,q.z))-.155;return smin(d,rod(p,vec3(.30,-.30,0.),vec3(.76,-.76,0.),.205),.16);}
float person(vec3 p){float d=length(p-vec3(0.,.44,0.))-.40;vec3 q=(p-vec3(0.,-.92,0.))*vec3(1.,1.,1.25);return min(d,smax(length(q)-.82,-(p.y+.80),.22));}
float crossed(vec3 p){return smin(rod(p,vec3(-.58,-.58,0.),vec3(.58,.58,0.),.20),rod(p,vec3(-.58,.58,0.),vec3(.58,-.58,0.),.20),.22);}
float one(float k,vec3 p){if(k<.5)return length(p)-.70;if(k<1.5)return letter(p);if(k<2.5)return pick(p);if(k<3.5)return rings(p);if(k<4.5)return bars(p);if(k<5.5)return lines(p);if(k<6.5)return glass(p);if(k<7.5)return person(p);return crossed(p);}
float map(vec3 p){
  float n=sin(p.x*3.1+T*1.1)*sin(p.y*2.6-T*.9)+.5*sin(p.y*4.1+p.z*3.+T*.8);
  vec3 q=p;q.xy+=W*.22*vec2(sin(p.y*2.3+T*3.1),sin(p.x*2.1-T*2.7));
  float d=one(AB.x,q);if(M>.001){float b=one(AB.y,q);float k=length(p*vec3(1.,.92,1.))-.74;float m=M;d=mix(d,k,smoothstep(0.,.55,m)*(1.-smoothstep(.45,1.,m)));d=mix(d,b,smoothstep(.38,1.,m));}
  if(W>.01){for(int i=0;i<3;i++){float f=float(i);vec3 c=vec3(sin(T*2.1+f*2.4),cos(T*1.7+f*2.1),sin(T*1.3+f*1.7)*.5)*(.50+.50*W);d=smin(d,length(p-c)-.16*W-.02,.35);}}
  return d+n*(.0085+.040*W+.012*L);}
vec3 normal(vec3 p){vec2 e=vec2(.0016,-.0016);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
float up(float a,float b,float x){return smoothstep(a,b,x);}
vec3 studio(vec3 d){
  float az=atan(d.x,d.z),kt=smoothstep(.12,.75,length(d.xz));float y=d.y+kt*(.10*sin(az*2.+.6)+.05*sin(az*5.-1.1));
  float c=.25*(1.-up(-1.05,-.50,y));                                       // light floor
  c+=.030+.05*up(-.5,-.1,y)*(1.-up(-.1,.0,y));
  float sky=up(-.018,.022,y);c+=sky*(1.10*exp(-max(y,0.)*4.2)+.015);         // horizon: sharp below, fading upwards
  float u=az+.35*sin(y*3.);
  c+=1.75*up(.60,.645,y)*(1.-.72*up(.80,.985,d.y))*mix(1.,.25+.75*up(-.9,.5,sin(az+.9)),kt); // the big lamp above
  c+=1.15*up(1.18,1.24,u)*(1.-up(1.42,1.52,u))*up(-.62,-.5,d.y)*(1.-up(.42,.62,d.y));        // the strip at the right
  c*=1.-.55*up(.12,.40,y)*(1.-up(.40,.62,y));
  return c*mix(vec3(1.0,.995,.985),vec3(.955,.985,1.045),up(-.6,.7,d.y));}
float march(vec3 o,vec3 d,float t,float far,out float near){near=9.;float h=1.;for(int i=0;i<STEPS;i++){h=map(o+d*t);near=min(near,h/t);if(h<.0005*t||t>far)break;t+=h*(W>.02||M>.001?.72:.90);}return h<.0022*t?t:far+1.;}
void main(){
  vec2 u=(gl_FragCoord.xy-.5*R-O.xy*R)/min(R.x,R.y)*2.;
  vec3 o=vec3(0.,0.,5.2),d=normalize(vec3(u*O.z,-3.9));
  mat2 a=rot(V.x),b=rot(V.y);o.yz=b*o.yz;d.yz=b*d.yz;o.xz=a*o.xz;d.xz=a*d.xz;
  float bb=dot(o,d),cc=dot(o,o)-2.35,dd=bb*bb-cc;if(dd<0.){gl_FragColor=vec4(0.);return;}
  float t0=max(-bb-sqrt(dd),0.),tz=-bb+sqrt(dd),near;float t=march(o,d,t0,tz,near);
  float px=2.2/min(R.x,R.y)*O.z/3.9;
  float al=1.;if(t>tz){al=1.-smoothstep(0.,px*1.5,near);if(al<=0.01){gl_FragColor=vec4(0.);return;}   // the soft edge
    float q=t0,k=9.,b=t0;for(int i=0;i<28;i++){float h=map(o+d*q);if(h/q<k){k=h/q;b=q;}if(q>tz)break;q+=max(h*.9,.01);}t=b;}
  vec3 p=o+d*t,n=normal(p),r=reflect(d,n);vec3 c;float f=pow(1.-max(dot(-d,n),0.),5.);
  vec3 rw=r;rw.xz=rw.xz*a;rw.yz=rw.yz*b;c=vec3(studio(rw+vec3(0.,.011,0.)).r,studio(rw).g,studio(rw-vec3(0.,.011,0.)).b);
#ifdef MIRROR
  float t2=.03,h2,q=1.;bool hit=false;for(int i=0;i<26;i++){h2=map(p+n*.010+r*t2);if(h2<.0025+.002*t2){hit=true;break;}q=min(q,h2/t2);t2+=max(h2*.85,.010);if(t2>2.7)break;}
  if(hit){vec3 p2=p+r*t2,n2=normal(p2),r2=reflect(r,n2);r2.xz=r2.xz*a;r2.yz=r2.yz*b;c=studio(r2)*vec3(.74,.75,.77);}else c*=mix(.42,1.,smoothstep(.0,.16,q)); // it mirrors itself
#endif
  c=(c*mix(.92,1.,f)+f*.06)*C;
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(.4545));
  gl_FragColor=vec4(c*al,al);}`;

  // The shader is built in the background while the page goes on loading: asking for it too early would hold up
  // everything else. Phones that can say when it is done are asked, the others get a quarter of a second.
  const later = gl.getExtension("KHR_parallel_shader_compile"), patience = opt.keep ? 0 : 250;
  const quad = () => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); };
  function link(steps, mirror) {
    const part = (type, source) => { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); return s; };
    const p = gl.createProgram(); gl.attachShader(p, part(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(p, part(gl.FRAGMENT_SHADER, (mirror ? "#define MIRROR\n" : "") + "#define STEPS " + steps + "\n" + FRAGMENT)); gl.linkProgram(p); return p;
  }
  function take(p) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    gl.useProgram(p); const at = gl.getAttribLocation(p, "p"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const u = {}; for (const k of ["R", "T", "M", "W", "L", "AB", "V", "O", "C"]) u[k] = gl.getUniformLocation(p, k); return u;
  }
  let light = false, dead = false, u = null, next = null, born = 0; const steps = opt.steps || 64;
  const start = () => { quad(); u = null; next = light ? link(44, false) : link(steps, opt.mirror !== false); born = performance.now(); };
  const busy = () => !!patience && !gl.isContextLost() && (later ? !gl.getProgramParameter(next, later.COMPLETION_STATUS_KHR) : performance.now() - born < patience);
  // Can it draw? A shader that has just been finished is taken into use here. null = this phone cannot do it at all
  function ready() {
    if (next && !busy()) { const v = take(next); next = null; if (v) u = v; else if (!u && !gl.isContextLost()) dead = true; }
    return dead ? null : !!u;
  }
  start(); if (!patience && !ready()) return null;
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); u = next = null; }); // the phone took the graphics memory back
  canvas.addEventListener("webglcontextrestored", start);

  const st = { a: 1, b: 1, m: 0, w: 0, l: 0, vx: .35, vy: .12, s: 1, ox: 0, oy: 0, t: 0, c: [1, 1, 1] };
  function draw() {
    if (!ready()) return; gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u.R, canvas.width, canvas.height); gl.uniform1f(u.T, st.t); gl.uniform1f(u.M, st.m); gl.uniform1f(u.W, st.w); gl.uniform1f(u.L, st.l);
    gl.uniform2f(u.AB, st.a, st.b); gl.uniform3f(u.V, st.vx, st.vy, 0); gl.uniform4f(u.O, st.ox, st.oy, 1 / st.s, 0); gl.uniform3f(u.C, ...st.c); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // For phones that cannot keep up: fewer steps, and the metal no longer mirrors itself
  const lighter = () => { if (light || !u) return false; light = true; next = link(44, false); born = performance.now(); return true; };
  return { st, draw, ready, lighter, SHAPES, gl };
};
