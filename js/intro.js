/* TopLad cinematic galaxy intro — GPU particle formation */
(() => {
  const root=document.getElementById('toplad-intro');
  const canvas=document.getElementById('toplad-intro-canvas');
  if(!root||!canvas)return;
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const gl=canvas.getContext('webgl',{alpha:false,antialias:true,powerPreference:'high-performance'});
  let raf=0,start=0,leaving=false,revealed=false;
  const destination=root.dataset.destination||'https://toplad-next.vercel.app';
  const finish=()=>{if(leaving)return;leaving=true;cancelAnimationFrame(raf);root.classList.add('is-leaving');window.setTimeout(()=>window.location.replace(destination),1050);};
  const reveal=()=>{if(revealed)return;revealed=true;root.classList.add('is-revealed');window.setTimeout(finish,3600);};
  if(reduced){root.classList.add('is-reduced');window.setTimeout(reveal,1200);return;}
  if(!gl){window.setTimeout(reveal,10500);return;}

  const vertex=`
    attribute float aIndex;
    uniform float uTime;
    uniform float uProgress;
    uniform vec2 uResolution;
    varying float vAlpha;
    varying float vTemp;
    varying float vGlow;
    float hash(float n){return fract(sin(n)*43758.5453123);}
    void main(){
      float id=aIndex;
      float a=hash(id*12.9898), b=hash(id*78.233), c=hash(id*39.425), d=hash(id*17.173);
      float arm=floor(a*4.0);
      float radius=pow(b,0.68)*1.02;
      float armJitter=(c-.5)*.78+(d-.5)*.22;
      float twist=radius*(7.4+hash(id*8.3)*2.6);
      float angle=twist+arm*1.5707963+armJitter;
      float clump=sin(radius*29.0+arm*4.1+c*9.0)*.5+.5;
      float lane=sin(radius*17.0+arm*2.7+d*5.0);
      float spread=mix(.012,.105,c)*(0.58+clump*.72);
      float irregular=(hash(id*91.7)-.5)*.075*(.3+radius);
      vec2 galaxy=vec2(cos(angle),sin(angle))*radius;
      galaxy+=vec2(cos(angle+1.5708),sin(angle+1.5708))*((c-.5)*spread+irregular);
      galaxy+=vec2((d-.5)*.052,(a-.5)*.052);
      galaxy*=1.0+lane*.035;
      float innerBias=pow(a,1.6);
      vec2 core=vec2(cos(c*6.283)*(.025+innerBias*.13),sin(c*6.283)*(.025+innerBias*.13));
      float form=smoothstep(0.0,1.0,uProgress);
      float spin=(1.0-form)*uTime*2.1+uTime*(.12+radius*.09);
      mat2 rotation=mat2(cos(spin),-sin(spin),sin(spin),cos(spin));
      vec2 p=mix(core,galaxy,form);
      p=rotation*p;
      p*=1.0+.012*sin(uTime*.7);
      gl_Position=vec4(p.x*uResolution.y/uResolution.x,p.y,0.0,1.0);
      float brightStar=step(.84,d);
      gl_PointSize=(.75+c*1.55+brightStar*(1.8+d*2.2))*(.84+.16*sin(uTime*1.5+a*18.0));
      vAlpha=(.42+b*.58)*(.7+.3*clump);
      vTemp=hash(id*4.71);
      vGlow=brightStar;
    }`;
  const fragment=`
    precision mediump float;
    varying float vAlpha;
    varying float vTemp;
    varying float vGlow;
    void main(){
      vec2 q=gl_PointCoord-.5;
      float dist=length(q);
      float core=1.0-smoothstep(.025,.22,dist);
      float halo=exp(-dist*8.5)*.42;
      float bloom=exp(-dist*4.2)*.12;
      vec3 ice=vec3(.52,.70,.92);
      vec3 silver=vec3(.72,.76,.80);
      vec3 white=vec3(1.0,.96,.88);
      vec3 warm=vec3(.78,.56,.39);
      vec3 star=mix(ice,silver,smoothstep(.12,.42,vTemp));
      star=mix(star,white,smoothstep(.42,.76,vTemp));
      star=mix(star,warm,smoothstep(.82,.99,vTemp)*.82);
      star=mix(star,vec3(1.0),core*.62);
      float intensity=clamp((core*.56+halo*.22+bloom*.08)*(vAlpha+.16+vGlow*.22),0.0,.24);
      gl_FragColor=vec4(star,intensity);
    }`;
  const compile=(type,src)=>{const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){console.warn(gl.getShaderInfoLog(sh));return null;}return sh;};
  const vs=compile(gl.VERTEX_SHADER,vertex),fs=compile(gl.FRAGMENT_SHADER,fragment);
  if(!vs||!fs){window.setTimeout(reveal,10500);return;}
  const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){window.setTimeout(finish,9800);return;}
  gl.useProgram(program);
  const count=Math.min(240000,Math.max(110000,Math.floor(window.innerWidth*window.innerHeight/2.4)));
  const points=new Float32Array(count);for(let n=0;n<count;n++)points[n]=n+1;
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
  const attr=gl.getAttribLocation(program,'aIndex');gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,1,gl.FLOAT,false,0,0);
  const timeLoc=gl.getUniformLocation(program,'uTime'),progressLoc=gl.getUniformLocation(program,'uProgress'),resLoc=gl.getUniformLocation(program,'uResolution');
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.clearColor(.003,.006,.014,1);
  let w=0,h=0,dpr=1;
  const resize=()=>{dpr=Math.min(window.devicePixelRatio||1,1.6);w=Math.floor(window.innerWidth*dpr);h=Math.floor(window.innerHeight*dpr);canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);gl.uniform2f(resLoc,w,h);};
  resize();window.addEventListener('resize',resize,{passive:true});
  const draw=now=>{if(!start)start=now;const t=(now-start)/1000;const progress=Math.min(1,Math.max(0,(t-1.25)/4.2));gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform1f(timeLoc,t);gl.uniform1f(progressLoc,progress);gl.drawArrays(gl.POINTS,0,count);if(t<10.2)raf=requestAnimationFrame(draw);else reveal();};
  raf=requestAnimationFrame(draw);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelAnimationFrame(raf);else if(!leaving)raf=requestAnimationFrame(draw);});
})();