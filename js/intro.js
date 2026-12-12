/* TopLad cinematic galaxy intro — GPU particle formation */
(() => {
  const root=document.getElementById('toplad-intro');
  const canvas=document.getElementById('toplad-intro-canvas');
  if(!root||!canvas)return;
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const gl=canvas.getContext('webgl',{alpha:false,antialias:true,powerPreference:'high-performance'});
  let raf=0,start=0,leaving=false,revealed=false, introAudio=null, introChimePlayed=false;
  function playIntroCharm(){
    if(introChimePlayed)return;
    introChimePlayed=true;
    try{
      let prefs={};
      try{prefs=JSON.parse(localStorage.getItem('toplad-workspace-settings-v1')||'{}')}catch{}
      if(prefs.introSound===false||prefs.sound==='off'||prefs.soundPack==='off'||Number(prefs.volume??35)<=0)return;
      const AudioCtx=window.AudioContext||window.webkitAudioContext;
      if(!AudioCtx)return;
      introAudio ||= new AudioCtx();
      if(introAudio.state==='suspended')introAudio.resume();
      const volume=Math.min(.045,Math.max(0,Number(prefs.volume??35)/100*.055));
      const pixel=prefs.soundPack!=='minimal';
      const notes=pixel?[659.25,880,1174.66]:[740,988];
      const now=introAudio.currentTime;
      notes.forEach((frequency,index)=>{
        const oscillator=introAudio.createOscillator(),gain=introAudio.createGain();
        const startAt=now+index*.115,duration=.2;
        oscillator.type=pixel?'square':'sine';
        oscillator.frequency.setValueAtTime(frequency,startAt);
        oscillator.frequency.exponentialRampToValueAtTime(frequency*.82,startAt+duration);
        gain.gain.setValueAtTime(.0001,startAt);
        gain.gain.exponentialRampToValueAtTime(volume,startAt+.018);
        gain.gain.exponentialRampToValueAtTime(.0001,startAt+duration);
        oscillator.connect(gain);gain.connect(introAudio.destination);
        oscillator.start(startAt);oscillator.stop(startAt+duration+.025);
      });
    }catch(e){/* Intro sound is optional and must never block navigation. */}
  }
  /* Browsers require an explicit gesture before audio can play. The first tap/key
     during the intro unlocks and plays the subtle, user-configurable charm. */
  const unlockIntroAudio=()=>{playIntroCharm();document.removeEventListener('pointerdown',unlockIntroAudio,true);document.removeEventListener('keydown',unlockIntroAudio,true)};
  document.addEventListener('pointerdown',unlockIntroAudio,true);
  document.addEventListener('keydown',unlockIntroAudio,true);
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
      float radius=pow(b,0.72)*1.02;
      float twist=radius*9.1;
      float angle=twist+arm*1.5707963+(c-.5)*.46+(d-.5)*.13;
      float clump=sin(radius*33.0+arm*5.0+c*6.283)*.5+.5;
      float spread=mix(.014,.065,c);
      vec2 galaxy=vec2(cos(angle),sin(angle))*radius;
      galaxy+=vec2(cos(angle+1.5708),sin(angle+1.5708))*((c-.5)*spread);
      galaxy+=vec2((d-.5)*.025,(a-.5)*.025);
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
      gl_PointSize=(1.8+c*3.2+brightStar*(3.2+d*2.8))*(.82+.18*sin(uTime*1.5+a*18.0));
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
      float core=1.0-smoothstep(.025,.23,dist);
      float halo=exp(-dist*7.0)*.8;
      float bloom=exp(-dist*3.0)*.32;
      vec3 blue=vec3(.55,.76,1.0);
      vec3 white=vec3(1.0,.97,.91);
      vec3 amber=vec3(1.0,.66,.42);
      vec3 star=mix(blue,white,smoothstep(.18,.82,vTemp));
      star=mix(star,amber,smoothstep(.91,.99,vTemp)*.72);
      star=mix(star,vec3(1.0),core*.75);
      float intensity=(core*1.85+halo*1.45+bloom*.8)*(vAlpha+.48+vGlow*.55);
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