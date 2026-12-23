"use strict";
// Cache the longitude, latitude and lighting of each point on the visible
// sphere. Rotation then needs only texture reads, even without WebGL.
function initWorlds(refresh) {
  const earth=document.getElementById("earth");
  const scene=earth.parentElement;
  const visible=new Set(), renderers=new Map();
  let rotation=0, time=0;
  const tau=2*Math.PI;

  async function texture(name) {
    const img=new Image();
    img.src=name+".webp";
    await img.decode();
    const canvas=document.createElement("canvas");
    canvas.width=img.width;canvas.height=img.height;
    const ctx=canvas.getContext("2d");
    ctx.drawImage(img,0,0);
    return ctx.getImageData(0,0,img.width,img.height).data;
  }

  function projectEarth(w,h,ctx,night,clouds){
    const radius=Math.max(.985*w,1.13*h);
    const rim=radius+.016*h;
    const frame=ctx.createImageData(w,h);
    const pixels=frame.data;
    const map=new Int32Array(w*h);
    const light=new Float32Array(w*h);
    const glow=new Float32Array(w*h);
    const angle=Math.asin(.13*w/radius);
    scene.style.setProperty("--radius",radius/w*100+"%");
    scene.style.setProperty("--rise",(rim-radius*Math.cos(angle))/h*100+"%");
    for(let y=0,p=0;y<h;y++){
      const b=(rim-y)/radius;
      for(let x=0;x<w;x++,p++){
        const a=(x-w/2)/radius;
        const r=a*a+b*b;
        if(r>1){map[p]=-1;continue}
        // Perspective ray intersection at a camera distance of two radii.
        const k=Math.sqrt(3)/(2+Math.sqrt(1-r));
        const lon=Math.atan2(a*k,2-Math.sqrt(3)*k)/tau;
        const lat=Math.asin(b*k)/tau;
        const row=Math.min(1023,Math.max(0,Math.round(768-4096*lat)));
        map[p]=(row<<12)+(Math.round(lon*4096)&4095);
        const depth=radius*(1-Math.sqrt(r))/h;
        const sun=Math.exp(-((a-.13*w/radius)**2)*8);
        glow[p]=Math.exp(-depth*11)*(.56+.58*sun)+Math.exp(-depth*78);
        light[p]=(.26+.52*sun)*(.25+.75*Math.exp(-depth*2.5));
        pixels[p*4+3]=255;
      }
    }
    // The two 4096-pixel maps span all longitudes and 67.5°N to 22.5°S.
    return t=>{
      const u=rotation+3555-t*11, v=u-76-t*1.9;
      const ground=Math.floor(u),cloud=Math.floor(v);
      const mix=v-cloud, blend=u-ground;
      for(let p=0;p<map.length;p++){
        const n=map[p];
        if(n<0)continue;
        const row=n&~4095;
        const ci=(row+((n+cloud)&4095))*4;
        const ni=(row+((n+ground)&4095))*4;
        const cn=(row+((n+cloud+1)&4095))*4;
        const nn=(row+((n+ground+1)&4095))*4;
        const haze=glow[p];
        const fog=clouds[ci]+mix*(clouds[cn]-clouds[ci]);
        const city=(night[ni]+blend*(night[nn]-night[ni]))*(1.55-fog*.004);
        const sky=(fog+night[ni+2]*1.25)*light[p];
        pixels[p*4]=2+sky*.8+city+haze*70;
        pixels[p*4+1]=5+sky*.98+city*.76+haze*132;
        pixels[p*4+2]=11+sky*1.2+city*.4+haze*205;
      }
      ctx.putImageData(frame,0,0);
    };
  }

  function projectWorld(w,h,ctx,texture,name){
    const frame=ctx.createImageData(w,h),data=frame.data;
    const points=[],light=[],limb=[],indices=[];
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const a=(2*x+1)/w-1,b=(2*y+1)/h-1;
      const r=a*a+b*b;
      if(r>=1)continue;
      const z=Math.sqrt(1-r);
      const lat=Math.floor(512*(.5+Math.asin(b)/Math.PI));
      const lon=Math.floor(1024*(.5+Math.atan2(a,z)/tau));
      points.push((lat<<10)+lon);indices.push(4*(y*w+x));
      const dot=-a*.76-b*.58-z*.18;
      light.push(.055+Math.pow(Math.max(0,dot),.75)*1.32);
      limb.push(Math.pow(1-z,3)*(.5+Math.max(0,dot)));
    }
    const speed={moon:1.8,jupiter:6,saturn:4,neptune:3}[name];
    return t=>{
      const shift=Math.floor(t*speed);
      for(let i=0;i<indices.length;i++){
        const n=points[i],p=indices[i],q=4*((n&~1023)+((n-shift)&1023));
        const value=light[i],edge=limb[i];
        data[p]=texture[q]*value+edge*50;
        data[p+1]=texture[q+1]*value+edge*62+2;
        data[p+2]=texture[q+2]*value*1.04+edge*80+6;
        data[p+3]=255;
      }
      ctx.putImageData(frame,0,0);
    };
  }

  // One turn takes minutes, so 15 updates a second look continuous. Skipping
  // the rest keeps scrolling smooth on machines without a fast CPU.
  const interval=1/15;
  let painted=-1;

  const observer=new IntersectionObserver(entries=>{
    entries.forEach(e=>e.isIntersecting?visible.add(e.target):visible.delete(e.target));
    refresh();
  });
  const resize=new ResizeObserver(entries=>{
    for(const {target:el} of entries){
      const s=renderers.get(el);
      const ratio=Math.min(devicePixelRatio,el===earth?1.5:2,(el===earth?1440:480)/el.clientWidth);
      const w=Math.round(el.clientWidth*ratio),h=Math.round(el.clientHeight*ratio);
      if(!w||!h||(w===el.width&&h===el.height&&s.paint))continue;
      el.width=w;el.height=h;
      s.paint=s.build(w,h);
      s.paint(time);
    }
  });
  async function load(el){
    const ctx=el.getContext("2d");
    if(!ctx)return;
    const name=el.dataset.world;
    if(el===earth){
      const [night,clouds]=await Promise.all([texture("night"),texture("clouds")]);
      renderers.set(el,{build:(w,h)=>projectEarth(w,h,ctx,night,clouds)});
      scene.hidden=false;
    }else{
      const img=await texture(name);
      renderers.set(el,{build:(w,h)=>projectWorld(w,h,ctx,img,name)});
      el.parentElement.classList.add("ready");
    }
    resize.observe(el);observer.observe(el);
  }
  // Fetch each texture only when its section is about to scroll into view.
  const nearby=new IntersectionObserver(entries=>{
    for(const {isIntersecting,target:el} of entries){
      if(!isIntersecting)continue;
      nearby.unobserve(el);
      load(el).catch(()=>el.parentElement.hidden=true);
    }
  },{rootMargin:"600px"});
  load(earth).catch(()=>scene.hidden=true);
  document.querySelectorAll("[data-world]").forEach(el=>nearby.observe(el));
  function rotate(delta){
    rotation=(rotation+delta+4096)%4096;
    earth.setAttribute("aria-valuenow",Math.floor(rotation*360/4096));
    renderers.get(earth)?.paint?.(time);
  }
  let last;
  earth.onpointerdown=e=>{
    last=e.clientX;
    earth.setPointerCapture(e.pointerId);
  };
  earth.onpointermove=e=>{
    if(!earth.hasPointerCapture(e.pointerId))return;
    rotate((last-e.clientX)*750/earth.clientWidth);
    last=e.clientX;
  };
  earth.onkeydown=e=>{
    if(e.key==="ArrowRight"||e.key==="ArrowLeft"){
      e.preventDefault();rotate(e.key==="ArrowRight"?32:-32);
    }
  };
  return {visible,draw(t){
    time=t;
    if(t-painted<interval&&t>painted)return;
    painted=t;
    for(const el of visible)renderers.get(el)?.paint?.(t);
  }};
}
