/* Refract navigation labels and a local rendering of the page behind them.
   No screenshots, remote images, input values or external libraries are used. */
(function(){
  'use strict';
  const fragment = `
    precision highp float;
    uniform sampler2D glyphs,scene;
    uniform vec2 size,centre,radius,scaleXY,sceneSize;
    uniform float sceneShift,firstSlot,sidePad,labelY;
    uniform float lift,power,segment,slot,chosen,tint,drift,offsetX;
    uniform vec3 normalInk,selectedInk;
    varying vec2 uv;

    // The curved rim and the lifted lens have different normals and focal lengths.
    // Compose the two refractions before looking up the page.
    // Screen-space measurements, in CSS pixels. Preserve an undistorted core.
    uniform vec2 gleam;
    uniform float bevel,depth,dispersion;
    void main(){
      vec2 p=(uv-.5)*size;
      vec2 halfBar=size*.5-vec2(sidePad,7.);
      vec2 q=p-centre;
      vec2 z=vec2(sign(q.x)*max(abs(q.x)-segment,0.),q.y)/radius;
      float r=length(z);
      vec2 dir=z/max(.001,r);
      float mask=1.-smoothstep(.967,1.003,r);
      float l=mask*lift;
      float shoulder=smoothstep(.48,1.,r);
      float lensLip=smoothstep(1.-bevel,1.,r);
      vec2 ray=(q*.112+dir*depth*lensLip*lensLip*10.)*power*l;
      vec2 b=p-ray;
      vec2 k=vec2(sign(b.x)*max(abs(b.x)-halfBar.x+halfBar.y,0.),b.y);
      float d=length(k);
      vec2 n=k/max(d,.001);
      float inside=halfBar.y-d;
      float plate=smoothstep(-.25,.7,inside);
      float f=clamp(d/halfBar.y,0.,1.);
      float lip=smoothstep(1.-bevel,1.,f);
      float bendDistance=halfBar.y*depth*(.025*f*f+.365*lip*lip);
      vec2 bend=power*n*bendDistance;
      vec2 v=.5+((b-bend)*scaleXY+vec2(offsetX,sceneShift))/sceneSize;
      // Independent spectral separation follows the surface normal, not the slider scale.
      vec2 splitUV=dispersion*(n*lip*lip+dir*lensLip*l)/sceneSize;
      vec3 rgb=vec3(texture2D(scene,v-splitUV).r,texture2D(scene,v).g,texture2D(scene,v+splitUV).b);
      vec2 tap=vec2(1.45+1.65*tint)/sceneSize;
      vec3 a1=texture2D(scene,v+tap).rgb,a2=texture2D(scene,v-tap).rgb;
      vec3 a3=texture2D(scene,v+vec2(tap.x,-tap.y)).rgb,a4=texture2D(scene,v+vec2(-tap.x,tap.y)).rgb;
      vec3 nearColor=.25*(a1+a2+a3+a4);
      const vec3 L=vec3(.2126,.7152,.0722);
      float detail=smoothstep(.045,.38,dot(abs(rgb-nearColor)+.3*abs(a1-a2)+.3*abs(a3-a4),L));
      float dark=step(.5,normalInk.g);
      float lum=dot(nearColor,L);
      float risk=smoothstep(.10,.78,mix(1.-lum,lum,dark));
      vec3 surface=mix(vec3(.98,.996,.985),vec3(.075,.108,.094),dark);
      // Protect the ink locally. Avoid a row of repeated bright patches across the desktop brand.
      float cell=clamp(floor((p.x-firstSlot)/slot+.5),0.,labelY>1.?4.:5.);
      vec2 local=vec2(p.x-firstSlot-cell*slot,p.y-labelY);
      float cover=1.-smoothstep(.43,1.27,length(local/vec2(21.,13.)));
      if(labelY>1.)cover=max(cover,1.-smoothstep(.45,1.28,length((local+vec2(0.,20.))/vec2(21.,18.))));
      else if(p.x<firstSlot-slot*.5)cover=(1.-smoothstep(7.,24.,abs(p.y)))*(1.-smoothstep(158.,200.,p.x+halfBar.x));
      float edge=max(lip,lensLip*l);
      vec3 page=mix(rgb,nearColor,(.06+.64*tint+.30*detail*cover)*(1.-.62*edge));
      float protection=cover*(.27+.38*detail+.48*risk);
      page=mix(page,surface,clamp(.12*tint+protection,0.,.86));
      float opacity=mix(.33,.055,tint)+(.64+.20*tint)*edge+(.12+.2*l)*l;
      opacity=max(opacity,cover*(.45+.38*risk+.17*detail));
      float film=min(.96,opacity)*max(plate,l)*smoothstep(0.,.18,power);
      // Two opposing glints rotate in response to the touch/mouse position.
      vec2 key=normalize(vec2(-.57,-.82)+gleam*vec2(.96,.60));
      float spec=pow(abs(dot(n,key)),7.);
      float line=1.-smoothstep(.05,1.2,abs(inside-1.2));
      page=mix(page,vec3(1.),line*(.16+.63*spec));
      vec4 outColor=vec4(page,1.)*film;
      float glint=pow(abs(dot(dir,key)),5.);
      float side=lift*.12*dir.x*dir.x*max(0.,1.-abs(r-.93)*14.);
      outColor=mix(outColor,vec4(.08,.12,.11,1.),side);
      float ring=lift*(.09+.56*glint)*max(0.,1.-abs(r-.967)*29.);
      outColor=mix(outColor,vec4(1.),ring);
      if(lift>0.){
        // Colour belongs to the inside of the moving lens, including fragments
        // of neighbouring symbols. The rim stretches and splits their silhouettes.
        float rim=smoothstep(1.-bevel,1.,r);
        // Limit vertical refraction on short bars so top and bottom edges
        // don't repeat the tips of icons or the last strokes of a label.
        vec2 curve=dir*vec2(1.,clamp((radius.y-26.)*.05,.18,.62));
        vec2 warp=q*.132+curve*(.85*shoulder+7.6*depth*rim*rim);
        warp.x+=drift*2.6*shoulder;
        vec2 t=.5+(p-warp*power*lift)/size;
        vec2 split=curve*dispersion*(1.2*rim+.11*shoulder)*lift/size;
        float center=texture2D(glyphs,t).a;
        vec3 a=vec3(texture2D(glyphs,t-split).a,center,texture2D(glyphs,t+split).a);
        // Soft dispersion, with full-resolution ink outside the moving boundary.
        a=mix(vec3(center),a,.42);
        a=mix(vec3(texture2D(glyphs,uv).a),a,mask);
        float alpha=max(a.r,max(a.g,a.b));
        float selected=1.-step(.49,abs(floor((p.x-firstSlot)/slot+.5)-chosen));
        vec3 ink=mix(normalInk,selectedInk,mix(selected,mask,smoothstep(0.,.8,lift)));
        vec3 paper=vec3(1.-smoothstep(.4,.7,normalInk.g));
        vec3 rgb=ink*a+paper*(vec3(alpha)-a);
        outColor=vec4(rgb,alpha)+(1.-alpha)*outColor;
      }
      gl_FragColor=outColor;
    }
  `;
  const vertex=`attribute vec2 xy; varying vec2 uv;
    void main(){uv=xy*vec2(.5,-.5)+.5;gl_Position=vec4(xy,0.,1.);}`;
  function canvas2d(){
    const el=document.createElement('canvas');
    return el.getContext('2d');
  }
  function round(ctx,x,y,w,h,r){
    const d=Math.max(0,Math.min(w/2,h/2,r));
    ctx.beginPath();ctx.moveTo(x+d,y);
    ctx.arcTo(x+w,y,x+w,y+h,d);ctx.arcTo(x+w,y+h,x,y+h,d);
    ctx.arcTo(x,y+h,x,y,d);ctx.arcTo(x,y,x+w,y,d);ctx.closePath();
  }
  function font(cs){return cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily}
  function drawStrip(ctx,left,top,w,h){
    // This app uses flat cards, buttons and text. Rebuild only the intersecting strip.
    ctx.fillStyle=getComputedStyle(document.body).backgroundColor;ctx.fillRect(0,0,w,h);
    const range=document.createRange();
    const overlaps=r=>r.bottom>=top&&r.top<=top+h&&r.left<left+w&&r.right>left;
    // A wrapped text node has a separate painted run on each line. Sampling
    // the union rectangle would squeeze the paragraph into a single ghost line.
    function paintText(node,style){
      range.selectNodeContents(node);
      const boxes=range.getClientRects();
      if(!boxes.length)return;
      const text=node.nodeValue;
      let start=0;
      ctx.font=font(style);ctx.fillStyle=style.color;
      ctx.textBaseline='middle';ctx.textAlign='left';
      for(let line=0;line<boxes.length&&start<text.length;line++){
        const rect=boxes[line];
        if(rect.top>top+h)break;
        let end=text.length;
        if(line+1<boxes.length){
          // Find the break chosen by the browser, only when building the cache.
          let lo=start+1,hi=text.length;
          range.setStart(node,start);
          while(lo<hi){
            const mid=Math.ceil((lo+hi)/2);
            range.setEnd(node,mid);
            if(range.getClientRects().length>1)hi=mid-1;
            else lo=mid;
          }
          end=lo;
          if(end<text.length&&/[\uDC00-\uDFFF]/.test(text[end]))end++;
        }
        if(overlaps(rect)&&rect.width>0&&rect.height>0){
          const run=text.slice(start,end).replace(/\s+/g,' ').trim();
          if(run)ctx.fillText(run,rect.left-left,(rect.top+rect.bottom)*.5-top,rect.width);
        }
        start=end;
      }
    }
    function draw(el){
      const rect=el.getBoundingClientRect();
      if(!overlaps(rect)||!rect.width||!rect.height)return;
      const s=getComputedStyle(el);
      if(s.visibility==='hidden'||s.opacity==='0'||el.matches('input,select,textarea,svg,canvas,video,iframe,script'))return;
      const x=rect.left-left,y=rect.top-top;
      const color=s.backgroundColor;
      if(color!=='rgba(0, 0, 0, 0)'||parseFloat(s.borderTopWidth)>0){
        round(ctx,x,y,rect.width,rect.height,parseFloat(s.borderTopLeftRadius)||0);
        ctx.fillStyle=color;ctx.fill();
        if(parseFloat(s.borderTopWidth)>0){ctx.strokeStyle=s.borderTopColor;ctx.lineWidth=parseFloat(s.borderTopWidth);ctx.stroke()}
      }
      for(const child of el.childNodes){
        if(child.nodeType===1){draw(child);continue}
        if(child.nodeType!==3||!child.nodeValue.trim())continue;
        paintText(child,s);
      }
    }
    draw(document.getElementById('view'));
    const footer=document.querySelector('#app .footnote');if(footer)draw(footer);
  }
  function paintGlyphs(ctx,buttons,unit,w,h,first){
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle=ctx.strokeStyle='#fff';
    buttons.forEach((b,i)=>{
      const svg=b.querySelector('svg'),span=b.querySelector('.wf-label'),cs=getComputedStyle(span);
      const row=getComputedStyle(b.firstElementChild).flexDirection==='row';
      const x=w/2+first+i*unit,y=h/2;
      if(!svg){
        ctx.font=font(cs);ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillText(span.textContent,x,y+.5);
        return;
      }
      const iw=svg.clientWidth,ih=svg.clientHeight,lw=span.offsetWidth,lh=span.offsetHeight;
      const sx=row?x-(lw+5)*.5:x,sy=row?y:y-(lh+2)*.5;
      ctx.save();ctx.translate(sx,sy);const f=Math.min(iw/26,ih/25);ctx.scale(f,f);ctx.translate(-13,-12.5);
      ctx.lineCap='round';ctx.lineJoin='round';
      for(const shape of svg.children){
        if(shape.localName==='rect'){
          const a=k=>Number(shape.getAttribute(k));
          round(ctx,a('x'),a('y'),a('width'),a('height'),a('rx'));ctx.fill();
        }else{
          const path=new Path2D(shape.getAttribute('d'));
          if(shape.hasAttribute('stroke')){ctx.lineWidth=Number(shape.getAttribute('stroke-width'));ctx.stroke(path)}
          else ctx.fill(path);
        }
      }
      ctx.restore();ctx.font=font(cs).replace(/^[0-9]+ /,'530 ');ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(span.innerText,row?x+(iw+5)*.5:x,row?y:y+(ih+2)*.5+.45);
    });
  }
  window.createForestOptics=function(bar,buttons,wake,desktop){
    const sidePad=desktop?0:20;
    const canvas=document.createElement('canvas');
    canvas.className='wf-refraction';canvas.setAttribute('aria-hidden','true');
    const glyphs=canvas2d(),scene=canvas2d(),a11y=matchMedia('(prefers-reduced-transparency:reduce),(forced-colors:active),(prefers-contrast:more)');
    let gl,program,locations={},textures=[],broken=false,visible=false,dirty=true,key='',pageKey='',ratio=2;
    let ink,accent,sceneCenter=0,sceneHeight=0,barCenter=0,measureCenter=true;
    function viewportChanged(){measureCenter=true;wake()}
    function off(){
      if(visible){bar.classList.remove('wf-refracting','wf-optics');visible=false;dirty=true}
      return false;
    }
    let cpuPass;
    // Software refraction for devices without WebGL. Keep the native DOM glyphs.
    function softRenderer(){
     const out=canvas.getContext('2d'),pad=sidePad;
     const abs=Math.abs,min=Math.min,max=Math.max,sqrt=Math.sqrt;
     const sat=x=>min(1,max(0,x)),smooth=x=>{x=sat(x);return x*x*(3-2*x)};
     let key='',center=-1e5,src,sh,sw,pixels;
     bar.append(canvas);
     bar.dataset.renderer='cpu';
     return function(width,h,pitch,dx,sx,sy,bx,by,light,selected,tint,power,drift,span,offset,capX,trackCenter,restH,opt={}){
      const W=width+pad*2,H=h+14,dark=document.documentElement.dataset.theme==='dark',token=[W,H,dark].join('/');
      const box=bar.getBoundingClientRect();
      const pos=box.top+box.height/2+scrollY;
      if(key!==token){
       key=token;dirty=true;
       canvas.width=Math.round(W);canvas.height=Math.round(H);
       canvas.style.width=W+'px';canvas.style.height=H+'px';
       pixels=out.createImageData(canvas.width,canvas.height);
      }
      if(dirty||abs(pos-center)>164){
       center=Math.round(pos);dirty=false;
       sw=scene.canvas.width=Math.round(W*1.5);sh=scene.canvas.height=Math.round((H+400)*1.5);
       scene.setTransform(sw/W,0,0,sh/(H+400),0,0);
       drawStrip(scene,(document.documentElement.clientWidth-W)/2,center-scrollY-H/2-200,W,H+400);
       src=scene.getImageData(0,0,sw,sh).data;
      }
      const buf=pixels.data;buf.fill(0);
      const R=h/2,rx=capX*sx,ry=min(restH,span)*sy/2,seg=(span/2-capX)*sx;
      const P=power/75,T=tint/100,first=trackCenter-pitch*(desktop?2.5:2);
      const BW=opt.width||.34,D=opt.depth||.95,sep=opt.dispersion||0;
      const baseX=W/2+offset,baseY=(H+400)/2+pos-center;
      const step=4*sw,wide=width/2-R;
      const KX=-.57+(opt.x||0)*.96,KY=-.82+(opt.y||0)*.6,KL=sqrt(KX*KX+KY*KY);
      const eye=dark?25:250;
      let k=0;
      for(let y=0;y<canvas.height;y++){
       const py=y+.5-H/2;
       for(let x=0;x<canvas.width;x++,k+=4){
        const px=x+.5-W/2,q=px-dx;
        const zx=Math.sign(q)*max(0,abs(q)-seg)/rx,zy=py/ry,r=sqrt(zx*zx+zy*zy);
        const ml=light*(1-smooth((r-.967)/.036)),nx=zx/max(.001,r),ny=zy/max(.001,r);
        const ll=smooth((r-1+BW)/BW);
        const weight=ml,curve=D*ll*ll*10;
        const rayX=(q*.112+nx*curve)*weight*P,rayY=(py*.112+ny*curve)*weight*P;
        const u=px-rayX,v=py-rayY,s=Math.sign(u)*max(0,abs(u)-wide);
        const d=sqrt(s*s+v*v),f=min(1,d/R),plate=smooth(R-d+.15);
        if(plate+ml<.002)continue;
        const lip=smooth((f-1+BW)/BW);
        const turn=D*(.025*f*f+.365*lip*lip);
        const ax=s/max(.001,d),ay=v/max(.001,d);
        const X=4*(min(sw-6,max(5,Math.floor((baseX+(u-P*ax*R*turn)*bx)*sw/W)))+sw*min(sh-6,max(5,Math.floor((baseY+(v-P*ay*R*turn)*by)*sh/(H+400)))));
        const shift=4*(Math.round(1.5*(sep*(ax*lip*lip+nx*ll*ml)))+sw*Math.round(1.5*(sep*(ay*lip*lip+ny*ll*ml))));
        const size=Math.round(1.5*(1.45+1.65*T));
        const t1=(step+4)*size,t2=(step-4)*size;
        const red=src[X-shift],green=src[X+1],blue=src[X+shift+2];
        const rr=(src[X+t1]+src[X-t1]+src[X+t2]+src[X-t2])*.25;
        const gg=(src[X+t1+1]+src[X-t1+1]+src[X+t2+1]+src[X-t2+1])*.25;
        const bb=(src[X+t1+2]+src[X-t1+2]+src[X+t2+2]+src[X-t2+2])*.25;
        const dist=abs(px-first-Math.round((px-first)/pitch)*pitch),ly=py-(desktop?0:13);
        let fog,alpha,blur;
         const lum=(.21*rr+.72*gg+.07*bb)/255,risk=smooth(((dark?lum:1-lum)-.1)/.68);
         const detail=smooth((abs(gg-green)/255-.045)/.335);
         let cover=1-smooth((sqrt(dist*dist/441+ly*ly/169)-.43)/.84);
         if(desktop&&px<first-pitch*.5)cover=(1-smooth((abs(py)-7)/17))*(1-smooth((px+width/2-158)/42));if(!desktop)cover=max(cover,1-smooth((sqrt(dist*dist/441+(ly+20)*(ly+20)/324)-.45)/.83));
         const edge=max(lip,ll*ml);
         fog=min(.86,.12*T+cover*(.27+.38*detail+.48*risk));
         blur=(.06+.64*T+.30*detail*cover)*(1-.62*edge);
         alpha=min(.96,max(.33-.275*T+(.64+.20*T)*edge+(.12+.2*ml)*ml,cover*(.45+.38*risk+.17*detail)))*max(plate,ml)*smooth(P/.18);
        const a0=(ax*KX+ay*KY)/KL;
        const line=max(0,1-abs(R-d-1.3))*(.16+.63*a0**6);
        const top=1-line,blend=top*(1-fog),floor=255*line+top*fog*eye;
        buf[k]=floor+blend*(red+(rr-red)*blur);buf[k+1]=floor+blend*(green+(gg-green)*blur);buf[k+2]=floor+blend*(blue+(bb-blue)*blur);buf[k+3]=255*alpha;
       }
      }
      out.putImageData(pixels,0,0);
      bar.classList.add('wf-optics');visible=true;
      return false;
     };
    }

    function init(){
      gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true});
      if(!gl){cpuPass=softRenderer();return}
      program=gl.createProgram();
      for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
        const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);
        if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
        gl.attachShader(program,sh);gl.deleteShader(sh);
      }
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);const attr=gl.getAttribLocation(program,'xy');
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
      gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(attr);
      for(const k of 'glyphs scene size centre radius scaleXY sceneSize sceneShift firstSlot sidePad labelY lift power segment slot chosen tint drift offsetX normalInk selectedInk gleam bevel depth dispersion'.split(' '))locations[k]=gl.getUniformLocation(program,k);
      for(const [i,name] of ['glyphs','scene'].entries()){
        textures[i]=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,textures[i]);
        for(const f of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,f,gl.CLAMP_TO_EDGE);
        for(const f of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,f,gl.LINEAR);
        gl.uniform1i(locations[name],i);
      }
      bar.append(canvas);

    }
    function upload(i,ctx){
      gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,textures[i]);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,ctx.canvas);
    }
    function size(ctx,w,h,dpr){
      if(ctx.canvas.width!==Math.round(w*dpr))ctx.canvas.width=Math.round(w*dpr);
      if(ctx.canvas.height!==Math.round(h*dpr))ctx.canvas.height=Math.round(h*dpr);
      ctx.setTransform(ctx.canvas.width/w,0,0,ctx.canvas.height/h,0,0);
    }
    function color(cs,name){
      const n=parseInt(cs.getPropertyValue(name).trim().slice(1),16);
      return [(n>>16)/255,((n>>8)&255)/255,(n&255)/255];
    }
    function render(width,height,pitch,dx,sx,sy,bx,by,light,selected,tint,power,drift,span,offset,capX,trackCenter,restH,opt){
      if(broken||!power||a11y.matches)return off();
      const raised=light>=.008&&selected>=0;
      if(!raised)light=0;
      try{
        if(!gl&&!cpuPass)init();
        if(cpuPass)return cpuPass(...arguments);
        const w=width+2*sidePad,h=height+14;
        const first=trackCenter-pitch*(buttons.length-1)/2;
        const theme=document.documentElement.dataset.theme;
        const nextKey=[width,height,first,pitch,theme,devicePixelRatio].join(':');
        if(nextKey!==key){
          key=nextKey;dirty=true;
          ratio=desktop?Math.min(2,Math.max(1.5,devicePixelRatio)):Math.min(3,Math.max(2.5,devicePixelRatio));
          canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
          canvas.style.width=w+'px';canvas.style.height=h+'px';
          gl.viewport(0,0,canvas.width,canvas.height);
          const cs=getComputedStyle(bar);ink=color(cs,'--ink');accent=color(cs,'--accent-tab');
          size(glyphs,w,h,desktop?2:3);paintGlyphs(glyphs,buttons,pitch,w,h,first);upload(0,glyphs);
        }
        // Cache a band around the bar in document coordinates. Scrolling moves
        // the sampler through the band, with exactly the same lens at rest.
        const scroll=window.scrollY;
        if(measureCenter||dirty||desktop){
          const bounds=bar.getBoundingClientRect();
          barCenter=(bounds.top+bounds.bottom)*.5;
          measureCenter=false;
        }
        const center=scroll+barCenter;
        if(dirty||pageKey!==location.hash||Math.abs(center-sceneCenter)>(sceneHeight-h)*.5-8){
          // Keep each redraw on the same 1.5x texel grid to avoid shimmer.
          const pad=Math.min(576,Math.max(340,Math.round(window.innerHeight*.65)));
          sceneHeight=2*Math.ceil(h*.5+pad);
          sceneCenter=Math.round(center/2)*2;
          size(scene,w,sceneHeight,1.5);
          const left=(document.documentElement.clientWidth-w)*.5;
          drawStrip(scene,left,sceneCenter-scroll-sceneHeight*.5,w,sceneHeight);
          upload(1,scene);
          dirty=false;pageKey=location.hash;
        }
        const u=locations,baseRadius=Math.min(restH,span)/2;
        gl.uniform1f(u.firstSlot,first);gl.uniform1f(u.sidePad,sidePad);
        gl.uniform1f(u.labelY,desktop?0:13);
        gl.uniform2f(u.sceneSize,w,sceneHeight);
        gl.uniform1f(u.sceneShift,center-sceneCenter);
        gl.uniform2f(u.size,w,h);gl.uniform2f(u.centre,dx,0);
        gl.uniform2f(u.radius,capX*sx,baseRadius*sy);
        gl.uniform2f(u.scaleXY,bx,by);gl.uniform1f(u.segment,Math.max(0,span/2-capX)*sx);
        gl.uniform1f(u.drift,drift);gl.uniform1f(u.offsetX,offset);
        gl.uniform3fv(u.normalInk,ink);gl.uniform3fv(u.selectedInk,accent);
        gl.uniform1f(u.lift,light);gl.uniform1f(u.slot,pitch);gl.uniform1f(u.chosen,selected);
        gl.uniform2f(u.gleam,opt.x,opt.y);
        gl.uniform1f(u.bevel,opt.width);gl.uniform1f(u.depth,opt.depth);
        gl.uniform1f(u.dispersion,opt.dispersion);
        gl.uniform1f(u.tint,tint/100);gl.uniform1f(u.power,power/75);
        gl.drawArrays(gl.TRIANGLES,0,3);
        if(!visible){visible=true;bar.classList.add('wf-optics')}
        bar.classList.toggle('wf-refracting',raised);
        return true;
      }catch(e){bar.dataset.optics='fallback';broken=true;console.warn('Using CSS lens:',e.message);return off()}
    }
    function invalidate(){dirty=true;wake()}
    const view=document.getElementById('view');
    new MutationObserver(invalidate).observe(view,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','style','hidden']});
    new MutationObserver(invalidate).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    if(window.ResizeObserver)new ResizeObserver(invalidate).observe(view);
    document.addEventListener('transitionend',e=>{if(e.target===document.body||view.contains(e.target))invalidate()});
    a11y.addEventListener('change',invalidate);
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();broken=true;off();wake()});
    canvas.addEventListener('webglcontextrestored',()=>{broken=false;gl=null;key='';invalidate()});
    if(window.visualViewport)window.visualViewport.addEventListener('resize',viewportChanged,{passive:true});
    if(document.fonts)document.fonts.ready.then(invalidate);
    return {render,off,viewportChanged};
  };
})();

/* Word Forest navigation. Everything moves in slot coordinates.
   The plate follows the pressure with its own slower spring. */
(function () {
  'use strict';
  const symbols = {
    books: '<path d="M2.3 4.2c0-.86.63-1.42 1.47-1.36 3.55.22 6.1 1.15 8.1 2.73v16.2c-2.02-1.52-4.7-2.43-8.3-2.68-.72-.05-1.27-.56-1.27-1.28zM23.7 4.2c0-.86-.63-1.42-1.47-1.36-3.55.22-6.1 1.15-8.1 2.73v16.2c2.02-1.52 4.7-2.43 8.3-2.68.72-.05 1.27-.56 1.27-1.28z"/>',
    study: '<path d="M.9 8.1 11.8 2.9a2.8 2.8 0 0 1 2.4 0l10.9 5.2a1 1 0 0 1 0 1.8l-10.9 5.2a2.8 2.8 0 0 1-2.4 0L.9 9.9a1 1 0 0 1 0-1.8ZM5.1 13.7l5.99 2.86c1.19.57 2.63.57 3.82 0l5.99-2.86v4.07c0 1.72-3.64 3.66-7.9 3.66s-7.9-1.94-7.9-3.66zM22.45 13l1.8-.86v5.53l.58 2.21c.16.64-.26 1.05-.87 1.05h-1.3c-.67 0-.99-.44-.84-1.05l.63-2.21z"/>',
    dictation: '<path d="M2.55 10.3v4.4M6.72 6.8v11.4M10.9 2.7v19.6M15.1 7.9v9.2M19.28 5.2v14.6M23.45 10v5" stroke="currentColor" stroke-width="2.65" stroke-linecap="round" fill="none"/>',
    review: '<path d="M4.1 10a9.23 9.23 0 0 1 15.48-4L22 8.5M21.9 3v5.7h-5.7M21.9 15a9.23 9.23 0 0 1-15.48 4L4 16.5M4.1 22v-5.7h5.7" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.8"/>',
    stats: '<rect x="2.6" y="13.2" width="5.4" height="9" rx="1.55"/><rect x="10.3" y="7.9" width="5.4" height="14.3" rx="1.55"/><rect x="18" y="2.8" width="5.4" height="19.4" rx="1.55"/>'
  };
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  function spring(x){return {x,v:0}}
  function step(s,goal,w,damping,dt){
    s.v+=((goal-s.x)*w*w-2*w*damping*s.v)*dt;
    s.x+=s.v*dt;
  }
  function reset(s,value){s.x=value;s.v=0}
  function close(s,destination){return Math.abs(s.x-destination)<.0006 && Math.abs(s.v)<.014}
  // The desktop highlight belongs to the whole capsule. Keep it independent
  // of lens velocity and avoid redrawing the WebGL/CPU scene on every hover.
  function followHeader(surface, motion){
    let point=null, pending=0, visible=false;
    function hide(){
      if(visible)surface.style.setProperty('--beam','0');
      visible=false;
    }
    function clear(){
      point=null;
      hide();
    }
    function draw(){
      pending=0;
      if(!point||motion.matches||!surface.classList.contains('wf-desktop'))return hide();
      const rect=surface.getBoundingClientRect();
      if(!rect.width||!rect.height)return hide();
      const x=point.x-rect.left,y=point.y-rect.top,r=rect.height/2;
      const nearest=clamp(x,r,rect.width-r);
      const distance=Math.max(0,Math.hypot(x-nearest,y-r)-r);
      if(distance>=72)return hide();
      const t=1-distance/72;
      // ::before covers the border box. Percentage coordinates also work
      // while the bar is scaling on press or release.
      surface.style.setProperty('--beam-x',(100*clamp(x/rect.width,0,1)).toFixed(3)+'%');
      surface.style.setProperty('--beam-y',(100*clamp(y/rect.height,0,1)).toFixed(3)+'%');
      surface.style.setProperty('--beam',(t*t*(3-2*t)).toFixed(3));
      visible=true;
    }
    function queue(){
      if(point&&!pending)pending=requestAnimationFrame(draw);
    }
    function locate(e){
      if(e.pointerType!=='mouse'||motion.matches)return clear();
      point={x:e.clientX,y:e.clientY};
      queue();
    }
    for(const type of ['pointerdown','pointermove','pointerup']){
      window.addEventListener(type,locate,{passive:true,capture:true});
    }
    window.addEventListener('pointerout',e=>{if(!e.relatedTarget)clear()});
    window.addEventListener('pointercancel',clear);
    window.addEventListener('blur',clear);
    window.addEventListener('scroll',queue,{passive:true});
    window.addEventListener('resize',queue,{passive:true});
    document.addEventListener('visibilitychange',clear);
    motion.addEventListener('change',clear);
    return queue;
  }
  window.mountForestBar=function(bar,items,navigate,surface=bar){
    // The desktop rail occupies the right side of a wider sticky glass surface.
    const desktop=surface!==bar;
    bar.setAttribute('aria-label','主导航');
    const plateMarkup=desktop?'':'<div aria-hidden="true" class="wf-edge"></div><div aria-hidden="true" class="wf-plate"></div>';
    bar.innerHTML=plateMarkup+'<div id="'+(desktop?'topLens':'tabLens')+'" aria-hidden="true"></div>'+
      items.map(n=>{
        const icon=desktop?'':'<svg class="wf-icon" aria-hidden="true" viewBox="0 0 26 25">'+symbols[n.i]+'</svg>';
        return '<button type="button" data-hash="'+n.h+'"><span class="wf-symbol">'+icon+'<span class="wf-label">'+n.t+'</span></span></button>';
      }).join('');
    const buttons=Array.from(bar.querySelectorAll('button')),icons=buttons.map(el=>el.firstElementChild);
    const lens=bar.querySelector(desktop?'#topLens':'#tabLens'),plate=desktop?surface:bar.querySelector('.wf-plate');
    let surfaceWidth=0,trackCenter=0;
    const end=buttons.length-1, motion=matchMedia('(prefers-reduced-motion: reduce)');
    const refreshHeader=desktop?followHeader(surface,motion):null;
    const pos=spring(0),lift=spring(0),bodyLift=spring(0),strain=spring(0),compact=spring(0),glint=spring(0);
    let frame=0,clock=0,width=0,height=0,space=0,pitch=0,span=0,inset=4,wide=false;
    let index=-1,marked=-2,drag=null,target=0,heldUntil=0,collapsed=0,ready=false;
    const opt={x:0,y:0,width:.34,depth:.95,dispersion:.38};
    const sunX=spring(0),sunY=spring(0);
    let sunGoalX=0,sunGoalY=0;
    function tune(width,depth,dispersion){
      opt.width=clamp(width,.13,.65);
      opt.depth=clamp(depth,.15,1.5);
      opt.dispersion=clamp(dispersion,0,1.5);
      wake();
    }
    function lightAt(e){
      if(!width||motion.matches||(!drag&&(desktop||e.pointerType!=='mouse')))return;
      const r=surface.getBoundingClientRect();
      sunGoalX=clamp(2*(e.clientX-r.left)/r.width-1,-1,1);
      sunGoalY=clamp(2*(e.clientY-r.top)/r.height-1,-1,1);
      wake();
    }
    function fadeLight(){if(!sunGoalX&&!sunGoalY)return;sunGoalX=sunGoalY=0;wake()}
    bar.addEventListener('pointermove',lightAt,{passive:true});
    bar.addEventListener('pointerleave',()=>{if(!drag)fadeLight()});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])bar.addEventListener(type,fadeLight);
    window.addEventListener('blur',fadeLight);
    let glass=45,power=75,demo=false;
    const optics=window.createForestOptics(surface,buttons,wake,desktop);
    function setPower(v){
      power=Number.isFinite(+v)?clamp(+v,0,100):75;
      bar.dataset.power=power;paint();wake();
    }
    function preview(v){
      if(drag)cancel();
      demo=!!v;target=demo ? .5:Math.max(0,index);
      mark(demo?0:index);heldUntil=0;wake();
    }
    function setTint(raw){
      glass=clamp(Number.isFinite(+raw)?+raw:45,0,100);
      const k=glass/100;
      // CSS carries the broad background colours. The sampled layer adds
      // sharp detail without a second unbent copy of the same letters.
      const clear=Math.max(0,1-k/.45);
      surface.style.setProperty('--blur',(1.22+11.63*k+7.65*k*k).toFixed(1)+'px');
      surface.style.setProperty('--tint',(.07+.73*k).toFixed(3));
      surface.style.setProperty('--plain-blur',(7.5+13*k-6.9*clear).toFixed(1)+'px');
      surface.style.setProperty('--plain-tint',(.18+.62*k+.32*clear*clear).toFixed(3));wake();
    }
    function mark(i){
      if(marked===i)return;
      marked=i;
      bar.dataset.active=i<0?'none':String(i);
      buttons.forEach((b,k)=>b.classList.toggle('on',i===k));
    }
    function active(i){
      index=i;
      buttons.forEach((b,k)=>{
        if(i===k)b.setAttribute('aria-current','page');
        else b.removeAttribute('aria-current');
      });
    }
    function paint(){
      if(!width)return;
      const h=clamp(lift.x,0,1.16),c=clamp(compact.x,0,1), n=clamp(strain.x,-.52,1.12);
      const body=clamp(bodyLift.x,0,1.16),shine=clamp(glint.x,-1,1);
      const scale=desktop?1+.007*body+.002*n:1-.026*c+.037*body+.009*n;
      const sy=1-.026*c+.038*body-.013*n;
      const light=Math.min(1,h*1.16);
      const x=pos.x,mid=end/2;
      opt.x=clamp(sunX.x+.28*shine,-1,1);opt.y=sunY.x;
      if(!desktop){
        surface.style.setProperty('--beam-x',(50+opt.x*45).toFixed(1)+'%');
        surface.style.setProperty('--beam-y',(50+opt.y*50).toFixed(1)+'%');
        surface.style.setProperty('--beam',Math.min(.86,Math.hypot(opt.x,opt.y)*.72+.16*light).toFixed(2));
      }
      // A little lateral pull, then a soft limit at the screen edges.
      const offset=desktop?0:(1.5*clamp(x-mid,-1,1)+2.2*shine)*body;
      // Fit to the recorded Phone bar. Its rim grows from 159 to 212
      // while the bar grows from 182 to 188. Width follows height in portrait.
      const restH=height-2*inset;
      const raisedH=desktop?Math.min(height*1.06,span*.96):height*212/188;
      // Compensate for the desktop header's smaller horizontal stretch.
      const raisedW=wide?span*1.20:raisedH*1.45*(desktop?1.038/1.007:1);
      const sx=1+(raisedW/span-1)*h+.098*n;
      const yScale=1+(raisedH/restH-1)*h-.054*n;
      // Absorb overshoot in the centre position, preserving the glass silhouette.
      const bound=(width/2+space-6.1)/scale-span*sx/2;
      const travel=(x-mid)*pitch+offset/scale;
      const soft=1.8*light;
      const distance=Math.abs(travel);
      const dx=Math.sign(travel)*(soft>0 && distance>bound-soft
        ? bound-soft*Math.exp((bound-soft-distance)/soft)
        : Math.min(distance,bound))-offset/scale;
      // The central straight section occupies about a third of the raised lens.
      // CSS and the optical surface use the same radii before the two transforms.
      const capX=Math.min(span/2,(restH/2)*(1-light)+light*.48*restH*yScale*sy/(sx*scale));
      lens.style.borderRadius=capX.toFixed(3)+'px / '+(restH*.5)+'px';
      const px=width/2+dx-span/2;
      const edge=clamp(.5+(trackCenter+dx)/surfaceWidth,0,1);
      surface.style.transform='translate3d('+offset.toFixed(3)+'px,0,0) scale('+scale.toFixed(5)+','+sy.toFixed(5)+')';
      plate.style.setProperty('--light',light.toFixed(3));
      plate.style.setProperty('--focus',(edge*100).toFixed(1)+'%');
      lens.style.transform='translate3d('+px.toFixed(3)+'px,'+inset+'px,0) scale('+sx.toFixed(4)+','+yScale.toFixed(4)+')';
      lens.style.setProperty('--light',light.toFixed(3));
      lens.style.setProperty('--shine-x',(40+22*shine+21*opt.x).toFixed(1)+'%');
      lens.style.setProperty('--angle',(-13+30*shine+edge*13+24*opt.x+25*opt.y).toFixed(1)+'deg');
      if(optics.render(surfaceWidth,height,pitch,trackCenter+dx,sx,yScale,scale,sy,light,marked,glass,power,shine,span,offset,capX,trackCenter,restH,opt)){
        icons.forEach(icon=>{if(icon.style.transform!=='none')icon.style.transform='none'});
        return;
      }
      // Magnify the content at the lens centre. This works without SVG backdrop filters.
      icons.forEach((icon,i)=>{
        const d=clamp((dx/pitch+mid-i)/(.74+Math.max(0,n)*.13),-1,1);
        const weight=(1-d*d)**2*h;
        icon.style.transform=weight<.001?'none':
          'translate3d('+(-d*7.5*weight).toFixed(2)+'px,'+(-1.45*weight).toFixed(2)+'px,0) scale('+(1+.135*weight).toFixed(4)+')';
      });
    }
    function wake(){
      if(!frame && width)frame=requestAnimationFrame(animate);
    }
    function animate(now){
      frame=0;
      let dt=clock?clamp((now-clock)/1000,0,.05):1/90;clock=now;
      const up=!motion.matches&&(demo||drag||now<heldUntil)?1:0;
      const follow=drag&&drag.moving;
      const goal=up?0:collapsed;
      if(motion.matches){
        reset(sunX,0);reset(sunY,0);reset(pos,target);reset(lift,0);reset(bodyLift,0);reset(strain,0);reset(compact,goal);reset(glint,0);
      }else{
        // Short substeps keep the damping consistent on 60 Hz and 120 Hz screens.
        while(dt>0){
          const t=Math.min(dt,1/240);dt-=t;
          step(pos,target,follow?95:24,follow ? .88 : .646,t);
          step(lift,up,up?32:33,up ? .59 : .69,t);
          step(bodyLift,up,up?24:26,up ? .59 : .67,t);
          step(compact,goal,20,.88,t);
          const speed=clamp((Math.abs(pos.v)-1.65)/13,0,1);
          step(strain,speed*up,32,.46,t);
          step(sunX,sunGoalX,26,.82,t);step(sunY,sunGoalY,26,.82,t);
          step(glint,clamp(pos.v/11+(drag?drag.bias:0),-1,1),24,.74,t);
        }
      }
      const done=close(sunX,sunGoalX)&&close(sunY,sunGoalY)&&close(pos,target)&&close(lift,up)&&close(bodyLift,up)&&close(strain,0)&&close(compact,goal)&&close(glint,drag?drag.bias:0);
      if(done){
        reset(pos,target);reset(lift,up);reset(bodyLift,up);reset(strain,0);reset(compact,goal);
      }
      paint();
      if(!motion.matches&&(!done||(!drag&&!demo&&up)))wake();
      else clock=0;
    }
    function sync(i){
      if(i===index&&ready)return;demo=false;
      if(drag)cancel();
      const immediate=!ready||index<0||i<0||motion.matches;
      active(i);mark(i);
      target=Math.max(0,i);
      if(immediate){reset(pos,target);reset(lift,0);reset(bodyLift,0);reset(strain,0);heldUntil=0}
      else heldUntil=performance.now()+185;
      ready=true;paint();wake();
    }
    function commit(i){ demo=false;
      target=i;mark(i);active(i);
      heldUntil=performance.now()+Math.max(0,126*(1-clamp(lift.x,0,1)));
      wake();navigate(items[i].h);
    }
    function cancel(){demo=false;
      const d=drag;drag=null;heldUntil=0;
      target=Math.max(0,index);mark(index);
      if(d&&bar.hasPointerCapture(d.id))bar.releasePointerCapture(d.id);
      wake();
    }
    function measure(){
      const css=getComputedStyle(bar);
      const w=bar.offsetWidth?parseFloat(css.width):0,hh=bar.offsetHeight?parseFloat(css.height):0;
      if(w!==width||hh!==height){if(drag)cancel()}
      // A hidden rail may have changed routes while the other layout was active.
      if(!width&&w&&ready){
        reset(pos,target);reset(lift,0);reset(bodyLift,0);reset(strain,0);
        reset(glint,0);reset(compact,collapsed);heldUntil=0;
      }
      width=w;height=hh;
      if(desktop){
        surface.classList.toggle('wf-desktop',!!width);
        refreshHeader();
      }
      if(!width){
        optics.off();if(frame)cancelAnimationFrame(frame);frame=clock=0;
        if(desktop)surface.style.removeProperty('transform');
        return;
      }
      if(desktop){
        surfaceWidth=surface.clientWidth;
        trackCenter=bar.offsetLeft+width/2-surfaceWidth/2;
        pitch=span=width/buttons.length;
        inset=(height-lens.offsetHeight)/2;
        space=24;
        lens.style.width=span+'px';
        paint();wake();return;
      }
      surfaceWidth=width;
      inset=parseFloat(css.paddingLeft);
      wide=matchMedia('(orientation:landscape) and (max-height:500px)').matches;
      const inner=width-2*inset;
      const standard=inner*1.106/(buttons.length+.106);
      span=wide?standard:clamp((height-2*inset)*244/159,inner/5,inner*1.25/5.25);
      pitch=(inner-span)/(buttons.length-1);
      bar.style.setProperty('--gap',((span-pitch)*.5)+'px');
      lens.style.width=span+'px';
      space=Math.max(0,(document.documentElement.clientWidth-width)/2);
      paint();wake();
    }
    bar.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||drag||!width)return;
      const b=e.target.closest('button');if(!b)return;demo=false;
      const i=buttons.indexOf(b),r=b.getBoundingClientRect();
      const bias=clamp((e.clientX-r.left)/r.width-.5,-.5,.5);
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,i,moving:false,bias,offset:bias};
      lightAt(e);
      try{bar.setPointerCapture(e.pointerId)}catch(_){}
      if(index<0)reset(pos,i);
      target=i;mark(i);heldUntil=0;wake();
    });
    function track(e){
      if(!drag||drag.id!==e.pointerId)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moving){
        if(Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)){cancel();return}
        if(Math.abs(dx)<5)return;
        drag.moving=true;
      }
      const r=bar.getBoundingClientRect();
      const finger=(e.clientX-r.left)/r.width*width;
      const u=(finger-width/2)/pitch+end/2;
      const next=u-drag.offset*Math.exp(-Math.abs(dx)/36);
      target=clamp(next,0,end);
      drag.bias=clamp(next-target,-.48,.48);
      mark(Math.round(target));wake();
    }
    bar.addEventListener('pointermove',track);
    bar.addEventListener('pointerup',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      if(Math.abs(e.clientY-drag.y)>height*1.55){cancel();return}
      track(e);if(!drag)return;
      const i=drag.moving?Math.round(target):drag.i;
      drag=null;
      // Preserve incoming speed, with a single elastic impulse on release.
      pos.v=clamp(pos.v,-14,14);
      if(!motion.matches){strain.v-=6.8;bodyLift.v+=1.7}
      commit(i);
    });
    ['pointercancel','lostpointercapture'].forEach(type=>bar.addEventListener(type,e=>{
      if(drag&&e.pointerId===drag.id)cancel();
    }));
    bar.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(b&&e.detail===0)commit(buttons.indexOf(b));
      e.stopPropagation();
    });
    bar.addEventListener('keydown',e=>{
      const i=buttons.indexOf(e.target);if(i<0)return;
      const to={ArrowLeft:(i+end)%(end+1),ArrowRight:(i+1)%(end+1),Home:0,End:end}[e.key];
      if(e.key==='Escape'&&drag){e.preventDefault();cancel();return}
      if(typeof to==='number'){e.preventDefault();buttons[to].focus({preventScroll:true})}
    });
    function scroll(){
      const y=window.scrollY;
      const next=desktop?0:y>76?1:y<28?0:collapsed;
      if(next!==collapsed){collapsed=next;wake()}
      else if(power)wake();
    }
    window.addEventListener('scroll',scroll,{passive:true});
    window.addEventListener('blur',()=>{if(!demo)cancel()});
    // Safari's expanding address bar changes the viewport but not the tab pitch.
    let layoutWidth=window.innerWidth;
    window.addEventListener('resize',()=>{
      optics.viewportChanged();
      if(layoutWidth!==window.innerWidth||!window.ResizeObserver){
        layoutWidth=window.innerWidth;
        measure();
      }
    });
    window.addEventListener('pageshow',()=>{optics.viewportChanged();measure()});
    if(window.ResizeObserver){
      const observer=new ResizeObserver(measure);
      observer.observe(bar);
      if(desktop)observer.observe(surface);
    }
    motion.addEventListener('change',()=>{cancel();wake()});
    measure();scroll();
    return {sync,setTint,setPower,preview,tune};
  };
})();
