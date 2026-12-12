/* TopLad intro — lightweight procedural WebGL galaxy, no video assets */
(() => {
  const root = document.getElementById('toplad-intro');
  const canvas = document.getElementById('toplad-intro-canvas');
  if (!root || !canvas) return;
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = canvas.getContext('webgl', { alpha:false, antialias:true, powerPreference:'low-power' });
  let raf = 0, start = 0, program = null, buffer = null;
  const destination = root.dataset.destination || 'https://toplad-trading-agent-964p.vercel.app/memecoins.html';
  let leaving = false;
  const finish = () => {
    if (leaving) return;
    leaving = true;
    cancelAnimationFrame(raf);
    root.classList.add('is-leaving');
    window.setTimeout(() => { window.location.replace(destination); }, 950);
  };
  root.querySelector('[data-intro-skip]')?.addEventListener('click', (event) => { event.preventDefault(); finish(); });
  if (reduced) { window.setTimeout(finish, 1200); return; }
  if (!gl) { window.setTimeout(finish, 7600); return; }

  const vertex = `
    attribute float aIndex;
    uniform float uTime;
    uniform float uMorph;
    uniform vec2 uResolution;
    varying float vAlpha;
    varying float vSize;
    float hash(float n){return fract(sin(n)*43758.5453123);}
    void main(){
      float id=aIndex;
      float r1=hash(id*12.9898), r2=hash(id*78.233), r3=hash(id*39.425);
      float arm=floor(r1*5.0);
      float radius=pow(r2,0.62)*0.92;
      float angle=radius*15.5+arm*1.256637+r3*0.58;
      vec2 galaxy=vec2(cos(angle),sin(angle))*radius;
      galaxy.x*=1.28;
      galaxy += vec2((r3-.5)*.075,(r1-.5)*.075);
      vec2 field=vec2((r1-.5)*3.5,(r2-.5)*2.25);
      float morph=smoothstep(0.0,1.0,uMorph);
      vec2 p=mix(field,galaxy,morph);
      float rot=uTime*(0.045+radius*.055);
      p=mat2(cos(rot),-sin(rot),sin(rot),cos(rot))*p;
      float pulse=0.82+0.18*sin(uTime*1.4+r1*12.0);
      p*=1.0+0.018*sin(uTime*.5);
      gl_Position=vec4(p.x*uResolution.y/uResolution.x,p.y,0.0,1.0);
      gl_PointSize=(1.0+r3*2.1)*pulse*(1.0+uMorph*.65);
      vAlpha=(0.22+r2*.72)*(0.3+0.7*morph);
      vSize=gl_PointSize;
    }`;
  const fragment = `
    precision mediump float;
    varying float vAlpha;
    varying float vSize;
    void main(){
      vec2 q=gl_PointCoord-.5;
      float d=length(q);
      float core=1.0-smoothstep(.02,.5,d);
      float halo=exp(-d*11.0)*.42;
      vec3 c=mix(vec3(.35,.57,.95),vec3(.82,.9,1.0),core);
      gl_FragColor=vec4(c,(core*.68+halo)*vAlpha);
    }`;
  const compile=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){console.warn(gl.getShaderInfoLog(s));return null;}return s;};
  const vs=compile(gl.VERTEX_SHADER,vertex), fs=compile(gl.FRAGMENT_SHADER,fragment);
  if(!vs||!fs){window.setTimeout(finish,7600);return;}
  program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){window.setTimeout(finish,7600);return;}
  gl.useProgram(program);
  const count=Math.min(7200,Math.max(2600,Math.floor((window.innerWidth*window.innerHeight)/190)));
  const points=new Float32Array(count);for(let i=0;i<count;i++)points[i]=i+1;
  buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
  const loc=gl.getAttribLocation(program,'aIndex');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,1,gl.FLOAT,false,0,0);
  const timeLoc=gl.getUniformLocation(program,'uTime'), morphLoc=gl.getUniformLocation(program,'uMorph'), resLoc=gl.getUniformLocation(program,'uResolution');
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.clearColor(.008,.012,.025,1);
  let w=0,h=0,dpr=1;
  const resize=()=>{dpr=Math.min(window.devicePixelRatio||1,1.6);w=Math.floor(window.innerWidth*dpr);h=Math.floor(window.innerHeight*dpr);canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);gl.uniform2f(resLoc,w,h);};
  resize();window.addEventListener('resize',resize,{passive:true});
  const draw=(now)=>{if(!start)start=now;const t=(now-start)/1000;const morph=Math.min(1,Math.max(0,(t-1.1)/3.6));gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform1f(timeLoc,t);gl.uniform1f(morphLoc,morph);gl.drawArrays(gl.POINTS,0,count);if(t<8.3)raf=requestAnimationFrame(draw);else finish();};
  raf=requestAnimationFrame(draw);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelAnimationFrame(raf);else if(!root.classList.contains('is-leaving'))raf=requestAnimationFrame(draw);});
})();