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
    vec3 sampleGlass(vec2 v, vec2 offset, float blur){
      vec2 s=vec2(blur)/sceneSize;
      vec3 rgb=vec3(texture2D(scene,v-offset).r,texture2D(scene,v).g,texture2D(scene,v+offset).b);
      return .32*rgb+.17*(texture2D(scene,v+s).rgb+texture2D(scene,v-s).rgb+
                        texture2D(scene,v+vec2(s.x,-s.y)).rgb+texture2D(scene,v+vec2(-s.x,s.y)).rgb);
    }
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
      vec2 ray=(q*.13+dir*shoulder*(2.+10.*shoulder))*power*lift*step(r,1.);
      vec2 b=p-ray;
      vec2 k=vec2(sign(b.x)*max(abs(b.x)-halfBar.x+halfBar.y,0.),b.y);
      float d=length(k);
      vec2 n=k/max(d,.001);
      float inside=halfBar.y-d;
      float plate=smoothstep(-.1,.9,inside);
      float f=clamp(d/halfBar.y,0.,1.);
      float lip=f*f*f;
      // Rays turn back near the surface. Straight lines roll around both end caps.
      // Below the normal tint, keep the centre crisp. Concentrate the
      // reversal of the image near the rim instead of smearing whole lines.
      float clearAmount=1.-smoothstep(0.,.45,tint);
      float curveDepth=mix(.065*f+.39*lip*lip+.115*lip,
                           .045*f+.045*lip+.37*lip*lip*f,clearAmount);
      vec2 bend=power*n*halfBar.y*curveDepth;
      vec2 v=.5+((b-bend)*scaleXY+vec2(offsetX,sceneShift))/sceneSize;
      float spread=mix(1.45-.88*f-.28*l,.26+.10*f,clearAmount);
      vec3 page=sampleGlass(v,(bend*.024+ray*.075)/sceneSize,spread);
      float chroma=max(page.r,max(page.g,page.b))-min(page.r,min(page.g,page.b));
      float clarity=smoothstep(.04,.37,chroma);
      float edge=smoothstep(.38,1.,f);
      float baseFilm=mix(.177+.165*edge+.155*clarity,
                         .235+.064*edge+.107*clarity,clearAmount);
      float film=plate*baseFilm;
      film=mix(film,.175+.31*shoulder+.09*clarity+.054*clearAmount,l);
      film*=min(1.,power*1.7)*(1.19-.99*tint);
      film=mix(film,.15*film,(1.-mask)*lift*step(r,1.));
      float light=pow(abs(dot(n,vec2(.62,.785))),4.);
      float line=max(0.,1.-abs(inside-1.6)*.86);
      page=mix(page,vec3(1.),line*light*.48);
      // Keep the fine tab labels distinct from text passing underneath.
      float tabX=abs(mod(p.x-firstSlot+.5*slot,slot)-.5*slot);
      float label=(1.-smoothstep(9.,21.,tabX))*(1.-smoothstep(4.,12.,abs(p.y-labelY)));
      vec3 surface=mix(vec3(.98,.99,.98),vec3(.10,.12,.11),step(.5,normalInk.g));
      page=mix(page,surface,.38*label*clearAmount);
      vec4 outColor=vec4(page,1.)*film;
      // A thin meniscus follows the glass surface, even over an empty background.
      float glint=pow(abs(dot(dir,vec2(.55,.835))),3.);
      float side=lift*.083*dir.x*dir.x*max(0.,1.-abs(r-.93)*14.);
      outColor=mix(outColor,vec4(.08,.12,.11,1.),side);
      float ring=lift*(.055+.30*glint)*max(0.,1.-abs(r-.967)*29.);
      outColor=mix(outColor,vec4(1.),ring);

      if(lift>0.){
        // Colour belongs to the inside of the moving lens, including fragments
        // of neighbouring symbols. The rim stretches and splits their silhouettes.
        float rim=smoothstep(.60,1.,r);
        // Limit vertical refraction on short bars so top and bottom edges
        // don't repeat the tips of icons or the last strokes of a label.
        vec2 curve=dir*vec2(1.,clamp((radius.y-26.)*.05,.18,.62));
        vec2 warp=q*.132+curve*(.85*shoulder+8.7*rim*rim);
        warp.x+=drift*2.6*shoulder;
        vec2 t=.5+(p-warp*power*lift)/size;
        vec2 split=curve*(1.05*rim+.16*shoulder)*lift*power/size;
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
    function init(){
      gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true});
      if(!gl)throw Error('WebGL unavailable');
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
      for(const k of 'glyphs scene size centre radius scaleXY sceneSize sceneShift firstSlot sidePad labelY lift power segment slot chosen tint drift offsetX normalInk selectedInk'.split(' '))locations[k]=gl.getUniformLocation(program,k);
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
    function render(width,height,pitch,dx,sx,sy,bx,by,light,selected,tint,power,drift,span,offset,capX,trackCenter,restH){
      if(broken||!power||a11y.matches)return off();
      const raised=light>=.008&&selected>=0;
      if(!raised)light=0;
      try{
        if(!gl)init();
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
    const pos=spring(0),lift=spring(0),bodyLift=spring(0),strain=spring(0),compact=spring(0),glint=spring(0);
    let frame=0,clock=0,width=0,height=0,space=0,pitch=0,span=0,inset=4,wide=false;
    let index=-1,marked=-2,drag=null,target=0,heldUntil=0,collapsed=0,ready=false;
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
      surface.style.setProperty('--blur',(7.5+13*k-4.3*clear).toFixed(1)+'px');
      surface.style.setProperty('--tint',(.18+.62*k-.06*clear).toFixed(3));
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
      lens.style.setProperty('--shine-x',(34+25*shine).toFixed(1)+'%');
      lens.style.setProperty('--angle',(-13+30*shine+edge*13).toFixed(1)+'deg');
      if(optics.render(surfaceWidth,height,pitch,trackCenter+dx,sx,yScale,scale,sy,light,marked,glass,power,shine,span,offset,capX,trackCenter,restH)){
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
        reset(pos,target);reset(lift,0);reset(bodyLift,0);reset(strain,0);reset(compact,goal);reset(glint,0);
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
          step(glint,clamp(pos.v/11+(drag?drag.bias:0),-1,1),24,.74,t);
        }
      }
      const done=close(pos,target)&&close(lift,up)&&close(bodyLift,up)&&close(strain,0)&&close(compact,goal)&&close(glint,drag?drag.bias:0);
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
      if(desktop)surface.classList.toggle('wf-desktop',!!width);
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
    return {sync,setTint,setPower,preview};
  };
})();
