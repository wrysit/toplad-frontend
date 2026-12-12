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
    varying float vBright;
    float hash(float n){return fract(sin(n)*43758.5453123);}
    void main(){
      float id=aIndex;
      float a=hash(id*12.9898), b=hash(id*78.233), c=hash(id*39.425), d=hash(id*17.173);
      float arm=floor(a*4.0);
      float radius=pow(b,.72)*1.02;
      float twist=radius*(6.5+hash(id*8.3)*2.0);
      float angle=twist+arm*1.5707963+(c-.5)*.62+(d-.5)*.2;
      float irregular=(hash(id*91.7)-.5)*(.035+radius*.09);
      float clump=sin(radius*25.0+arm*3.2+c*8.0)*.5+.5;
      float width=(.012+c*.095)*(.48+clump*.9);
      vec2 tangent=vec2(cos(angle+1.5708),sin(angle+1.5708));
      vec2 galaxy=vec2(cos(angle),sin(angle))*radius+tangent*((c-.5)*width+irregular);
      galaxy+=vec2((d-.5)*.035,(a-.5)*.035);
      float coreAngle=c*6.2831853;
      vec2 core=vec2(cos(coreAngle),sin(coreAngle))*(.012+pow(b,2.0)*.12);
      float form=smoothstep(0.0,1.0,uProgress);
      float spin=(1.0-form)*uTime*2.25+uTime*(.12+radius*.08);
      mat2 rotation=mat2(cos(spin),-sin(spin),sin(spin),cos(spin));
      vec2 p=rotation*mix(core,galaxy,form);
      gl_Position=vec4(p.x*uResolution.y/uResolution.x,p.y,0.0,1.0);
      float giant=step(.91,d);
      float medium=step(.67,d);
      gl_PointSize=(1.15+c*2.25+medium*1.4+giant*(2.5+d*3.0))*(.88+.12*sin(uTime*1.4+a*20.0));
      vAlpha=.48+b*.52;
      vTemp=hash(id*4.71);
      vBright=giant;
    }`;
  const fragment=`
    precision mediump float;
    varying float vAlpha;
    varying float vTemp;
    varying float vBright;
    void main(){
      vec2 q=gl_PointCoord-.5;
      float r=length(q);
      float starCore=1.0-smoothstep(.035,.22,r);
      float glow=exp(-r*7.0);
      vec3 blue=vec3(.48,.68,.96);
      vec3 silver=vec3(.72,.78,.86);
      vec3 white=vec3(1.0,.98,.94);
      vec3 gold=vec3(1.0,.70,.49);
      vec3 col=mix(blue,silver,smoothstep(.08,.34,vTemp));
      col=mix(col,white,smoothstep(.34,.78,vTemp));
      col=mix(col,gold,smoothstep(.84,.99,vTemp)*.78);
      float alpha=(starCore*.92+glow*(.16+vBright*.34))*vAlpha;
      alpha=clamp(alpha,0.0,.98);
      col*=1.0+vBright*.8;
      gl_FragColor=vec4(col,alpha);
    }`;
  const compile=(type,src)=>{const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){console.warn(gl.getShaderInfoLog(sh));return null;}return sh;};
  const vs=compile(gl.VERTEX_SHADER,vertex),fs=compile(gl.FRAGMENT_SHADER,fragment);
  if(!vs||!fs){window.setTimeout(reveal,10500);return;}
  const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){window.setTimeout(finish,9800);return;}
  gl.useProgram(program);
  const count=Math.min(180000,Math.max(105000,Math.floor(window.innerWidth*window.innerHeight/3.2)));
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