// WebGL 2: static Blender GLBs with quantized attributes, vertex colors and embedded textures.
function mIdent(){var m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;return m;}
function mMul(a,b){var o=new Float32Array(16);for(var c=0;c<4;c++)for(var r=0;r<4;r++){var s=0;for(var k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s;}return o;}
function mPersp(fov,asp,n,f){var t=1/Math.tan(fov/2),m=new Float32Array(16);m[0]=t/asp;m[5]=t;m[10]=(f+n)/(n-f);m[11]=-1;m[14]=2*f*n/(n-f);return m;}
function cross(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
function norm(a){var l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l];}
function mLook(eye,tg){var z=norm([eye[0]-tg[0],eye[1]-tg[1],eye[2]-tg[2]]),x=norm(cross([0,1,0],z)),y=cross(z,x),m=mIdent();
  m[0]=x[0];m[4]=x[1];m[8]=x[2];m[1]=y[0];m[5]=y[1];m[9]=y[2];m[2]=z[0];m[6]=z[1];m[10]=z[2];
  m[12]=-dot(x,eye);m[13]=-dot(y,eye);m[14]=-dot(z,eye);return m;}
function nodeMat(n){if(n.matrix&&n.matrix.length===16)return new Float32Array(n.matrix);
  var t=n.translation||[0,0,0],q=n.rotation||[0,0,0,1],s=n.scale||[1,1,1];
  var qx=q[0],qy=q[1],qz=q[2],qw=q[3],x2=qx+qx,y2=qy+qy,z2=qz+qz;
  var xx=qx*x2,xy=qx*y2,xz=qx*z2,yy=qy*y2,yz=qy*z2,zz=qz*z2,wx=qw*x2,wy=qw*y2,wz=qw*z2,m=mIdent();
  m[0]=(1-(yy+zz))*s[0];m[1]=(xy+wz)*s[0];m[2]=(xz-wy)*s[0];
  m[4]=(xy-wz)*s[1];m[5]=(1-(xx+zz))*s[1];m[6]=(yz+wx)*s[1];
  m[8]=(xz+wy)*s[2];m[9]=(yz-wx)*s[2];m[10]=(1-(xx+yy))*s[2];
  m[12]=t[0];m[13]=t[1];m[14]=t[2];return m;}
function normalMat(m){var a=m[0],b=m[1],c=m[2],d=m[4],e=m[5],f=m[6],g=m[8],h=m[9],i=m[10];
  var A=e*i-f*h,B=-(d*i-f*g),C=d*h-e*g,det=a*A+b*B+c*C||1;
  return new Float32Array([A/det,B/det,C/det,-(b*i-c*h)/det,(a*i-c*g)/det,-(a*h-b*g)/det,(b*f-c*e)/det,-(a*f-c*d)/det,(a*e-b*d)/det]);}
var COMP={5120:{gl:0x1400,size:1},5121:{gl:0x1401,size:1},5122:{gl:0x1402,size:2},5123:{gl:0x1403,size:2},5125:{gl:0x1405,size:4},5126:{gl:0x1406,size:4}};
var TCOUNT={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
var VERT="#version 300 es\nlayout(location=0) in vec3 aPos;layout(location=1) in vec3 aNormal;layout(location=2) in vec4 aColor;layout(location=3) in vec2 aUv;"+
"uniform mat4 uMVP;uniform mat4 uModel;uniform mat3 uNormalMat;out vec3 vNormal;out vec4 vColor;out vec2 vUv;out vec3 vWorld;"+
"void main(){vec4 w=uModel*vec4(aPos,1.0);vWorld=w.xyz;vNormal=uNormalMat*aNormal;vColor=aColor;vUv=aUv;gl_Position=uMVP*vec4(aPos,1.0);}";
var FRAG="#version 300 es\nprecision highp float;in vec3 vNormal;in vec4 vColor;in vec2 vUv;in vec3 vWorld;"+
"uniform vec4 uBaseColor;uniform sampler2D uTex;uniform int uUseTex;uniform int uUnlit;uniform vec3 uCamPos;uniform float uRoughness;out vec4 outColor;"+
"void main(){vec4 albedo=uBaseColor*vColor;if(uUseTex==1)albedo*=texture(uTex,vUv);vec3 color;"+
"if(uUnlit==1){color=albedo.rgb;}else{vec3 N=normalize(vNormal);if(!gl_FrontFacing)N=-N;vec3 V=normalize(uCamPos-vWorld);"+
"vec3 hemi=mix(vec3(.39,.32,.25),vec3(.75,.73,.69),N.y*.5+.5);"+
"vec3 L1=normalize(vec3(-.58,.85,.72));float d1=max(dot(N,L1),0.0);"+
"vec3 L2=normalize(vec3(.7,.18,-.65));float d2=max(dot(N,L2),0.0)*.23;"+
"vec3 H=normalize(L1+V);float shin=mix(90.0,8.0,uRoughness);"+
"float spec=pow(max(dot(N,H),0.0),shin)*mix(.07,.009,uRoughness);"+
"float rim=pow(1.0-clamp(dot(N,V),0.,1.),3.0)*.065;"+
"color=albedo.rgb*(hemi+d1*.48+d2)+spec+rim*vec3(1.0,.9,.7);}"+
"color=mix(color*12.92,1.055*pow(max(color,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,color));outColor=vec4(color,albedo.a);}";
function compile(gl,type,src){var s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s)||"shader");return s;}

// A stack of bounding circles keeps the camera steady as the model turns.
// Bound both ends of each height interval, including overhanging tails and paws.
const fov=.48, focal=1/Math.tan(fov/2);
function orbitProfile(parts,center,height){
  const steps=48, radii=new Float32Array(steps+1);
  for(const {positions,model:m} of parts){
    for(let i=0;i<positions.length;i+=3){
      const x=positions[i], y=positions[i+1], z=positions[i+2];
      const dx=m[0]*x+m[4]*y+m[8]*z+m[12]-center[0];
      const dy=m[1]*x+m[5]*y+m[9]*z+m[13]-center[1];
      const dz=m[2]*x+m[6]*y+m[10]*z+m[14]-center[2];
      const j=Math.min(steps-1,Math.max(0,Math.floor((dy/height+.5)*steps)));
      const r=Math.sqrt(dx*dx+dz*dz);
      radii[j]=Math.max(radii[j],r);
      radii[j+1]=Math.max(radii[j+1],r);
    }
  }
  return Array.from(radii,(r,i)=>({r,y:(i/steps-.5)*height}));
}
function fitDistance(profile,aspect,pitch){
  const c=Math.cos(pitch), s=Math.sin(pitch), f=focal/.94;
  // Project each circle against the left/right, top and bottom frustum planes.
  const side=Math.hypot(f/aspect,c), top=Math.abs(c-f*s), bottom=Math.abs(c+f*s);
  let d=0;
  for(const {r,y} of profile){
    d=Math.max(d,s*y+side*r,(s+f*c)*y+top*r,(s-f*c)*y+bottom*r);
  }
  return d;
}
function buildPrims(gl,buffer){
  var view=new DataView(buffer);
  if(view.getUint32(0,true)!==0x46546c67)throw new Error("不是 GLB 文件");
  var offset=12,gltf=null,bin=null;
  while(offset+8<=buffer.byteLength){
    var len=view.getUint32(offset,true),type=view.getUint32(offset+4,true),start=offset+8;
    if(type===0x4e4f534a)gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,start,len)));
    else if(type===0x004e4942)bin=new Uint8Array(buffer,start,len);
    offset=start+len;
  }
  if(!gltf||!bin)throw new Error("GLB 内容不完整");
  const binBytes=bin;
  function accBytes(index){
    var acc=gltf.accessors[index],bv=gltf.bufferViews[acc.bufferView];
    var comp=COMP[acc.componentType],count=TCOUNT[acc.type]||1,elem=comp.size*count;
    var stride=bv.byteStride||elem,s=(bv.byteOffset||0)+(acc.byteOffset||0),bytes;
    if(stride===elem)bytes=binBytes.subarray(s,s+elem*acc.count);
    else{bytes=new Uint8Array(elem*acc.count);
      for(var i=0;i<acc.count;i++)bytes.set(binBytes.subarray(s+i*stride,s+i*stride+elem),i*elem);}
    return{acc:acc,comp:comp,count:count,bytes:bytes};
  }
  var textures=new Map(),texJobs=[];
  (gltf.textures||[]).forEach(function(tex,i){
    var image=tex.source!==undefined?(gltf.images||[])[tex.source]:undefined;
    if(!image||image.bufferView===undefined)return;
    var bv=gltf.bufferViews[image.bufferView];if(!bv)return;
    var bytes=binBytes.subarray(bv.byteOffset||0,(bv.byteOffset||0)+bv.byteLength);
    texJobs.push(createImageBitmap(new Blob([bytes],{type:image.mimeType||"image/png"})).then(function(bmp){
      var t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,gl.RGBA,gl.UNSIGNED_BYTE,bmp);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      bmp.close();textures.set(i,t);
    }));
  });
  return Promise.all(texJobs).then(function(){
    const prims=[], parts=[];
    const min=[Infinity,Infinity,Infinity], max=min.map(v=>-v);
    function visit(nodeIndex,parent){
      var node=(gltf.nodes||[])[nodeIndex];if(!node)return;
      var model=mMul(parent,nodeMat(node));
      if(node.mesh!==undefined){
        var mesh=(gltf.meshes||[])[node.mesh];
        (mesh?mesh.primitives:[]).forEach(function(prim){
          if((prim.mode||4)!==4||prim.indices===undefined)return;
          const bounds=gltf.accessors[prim.attributes.POSITION];
          for(let corner=0;corner<8;corner++){
            const xyz=min.map((_,k)=>(corner & (1<<k) ? bounds.max : bounds.min)[k]);
            for(let k=0;k<3;k++){
              const value=xyz.reduce((sum,v,i)=>sum+model[i*4+k]*v,model[12+k]);
              min[k]=Math.min(min[k],value); max[k]=Math.max(max[k],value);
            }
          }
          var vao=gl.createVertexArray();gl.bindVertexArray(vao);
          function bindAttr(loc,name,normalized){
            var ai=prim.attributes[name];if(ai===undefined)return false;
            var a=accBytes(ai),buf=gl.createBuffer();
            if(name==='POSITION'){
              const Type=({5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5126:Float32Array})[a.acc.componentType];
              parts.push({model,positions:new Type(a.bytes.buffer,a.bytes.byteOffset,a.acc.count*3)});
            }
            gl.bindBuffer(gl.ARRAY_BUFFER,buf);
            gl.bufferData(gl.ARRAY_BUFFER,a.bytes,gl.STATIC_DRAW);
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc,a.count,a.comp.gl,normalized,0,0);return true;}
          bindAttr(0,"POSITION",false);
          if(!bindAttr(1,"NORMAL",true))gl.vertexAttrib3f(1,0,1,0);
          if(!bindAttr(2,"COLOR_0",true))gl.vertexAttrib4f(2,1,1,1,1);
          if(!bindAttr(3,"TEXCOORD_0",true))gl.vertexAttrib2f(3,0,0);
          var idx=accBytes(prim.indices),ib=gl.createBuffer();
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx.bytes,gl.STATIC_DRAW);
          gl.bindVertexArray(null);
          var mat=prim.material!==undefined?(gltf.materials||[])[prim.material]:undefined;
          var pbr=mat?mat.pbrMetallicRoughness:undefined;
          var bc=(pbr&&pbr.baseColorFactor)||[1,1,1,1];
          var ti=pbr&&pbr.baseColorTexture?pbr.baseColorTexture.index:undefined;
          prims.push({vao:vao,indexCount:idx.acc.count,indexType:idx.comp.gl,model:model,
            normalMat:normalMat(model),baseColor:[bc[0],bc[1],bc[2],bc[3]],
            roughness:pbr&&pbr.roughnessFactor!==undefined?pbr.roughnessFactor:0.8,
            doubleSided:!!(mat&&mat.doubleSided),
            texture:ti!==undefined?(textures.get(ti)||null):null,unlit:false,transparent:false});
        });
      }
      (node.children||[]).forEach(function(ch){visit(ch,model);});
    }
    var scene=(gltf.scenes||[])[gltf.scene||0];
    ((scene&&scene.nodes)||[]).forEach(function(n){visit(n,mIdent());});
    if(!prims.length)throw new Error("模型里没有可渲染的网格");
    const center=min.map((v,i)=>(v+max[i])/2),size=max.map((v,i)=>v-min[i]);
    return {prims,center,size,profile:orbitProfile(parts,center,size[1])};
  });
}

// Reuse the same orbit controls on the homepage, in the showroom and in details.
export function mountViewer(stage, url, name, onChange, compact=false) {
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-label',`${name}，拖动旋转，方向键转动，双指或加减键缩放`);
  canvas.tabIndex=0;
  const abort=new AbortController();
  const {signal}=abort;
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
  let program, scene, frame=0, last=0, visible=true, auto=false, zoom, az, pitch;
  const pointers=new Map(), uniforms={};
  // Leave the handle, tea surface and both clasped hands visible on first open.
  const cup=url.endsWith('/naicha.glb');
  const reset=()=>{
    az=cup ? .22 : (compact ? -.32 : -.23);
    pitch=cup ? .32 : .075;
    zoom=1;
  };
  reset();
  function draw() {
    if (!scene || signal.aborted) return;
    const {center,size,prims}=scene;
    const aspect=canvas.width/canvas.height;
    const vertical=Math.abs(Math.cos(pitch)), overhead=1-vertical;
    const width=Math.max(size[0],size[2]);
    const span=Math.max(vertical*size[1]+overhead*width,width/aspect);
    const distance=Math.max(span*2.61,fitDistance(scene.profile,aspect,pitch))/zoom;
    const eye=[center[0]+distance*vertical*Math.sin(az),center[1]+distance*Math.sin(pitch),center[2]+distance*vertical*Math.cos(az)];
    const vp=mMul(mPersp(fov,aspect,.015,100),mLook(eye,center));
    stage.style.setProperty('--floor',`${50+25*focal*vertical*size[1]/distance}%`);
    stage.style.setProperty('--shade',Math.max(0,1-2.8*Math.abs(pitch)));
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);gl.useProgram(program);
    gl.uniform3fv(uniforms.uCamPos,eye);gl.uniform1i(uniforms.uTex,0);
    for(const p of prims){
      gl.uniformMatrix4fv(uniforms.uMVP,false,mMul(vp,p.model));
      gl.uniformMatrix4fv(uniforms.uModel,false,p.model);
      gl.uniformMatrix3fv(uniforms.uNormalMat,false,p.normalMat);
      gl.uniform4fv(uniforms.uBaseColor,p.baseColor);
      gl.uniform1f(uniforms.uRoughness,p.roughness);
      gl.uniform1i(uniforms.uUseTex,p.texture?1:0);
      if(p.texture)gl.bindTexture(gl.TEXTURE_2D,p.texture);
      if(p.doubleSided)gl.disable(gl.CULL_FACE);else gl.enable(gl.CULL_FACE);
      gl.bindVertexArray(p.vao);gl.drawElements(gl.TRIANGLES,p.indexCount,p.indexType,0);
    }
    gl.bindVertexArray(null);
  }
  function tick(now){
    frame=0;
    if(auto)az+=Math.min(60,now-last)*.00042;
    last=now; draw(); if(auto)request();
  }
  function request(){if(visible && scene && !frame && !signal.aborted)frame=requestAnimationFrame(tick);}
  function resize(){
    const dpr=Math.min(devicePixelRatio,innerWidth<650?1.6:2);
    canvas.width=Math.max(Math.round(stage.clientWidth*dpr),1);
    canvas.height=Math.max(Math.round(stage.clientHeight*dpr),1);
    gl?.viewport(0,0,canvas.width,canvas.height);request();
  }
  function turn(v){auto=v;onChange({auto});request();}
  function setAngle(key){
    az=({left:90,right:-90,back:180}[key]||0)*Math.PI/180;
    pitch=key==='top'?1.5706:key==='bottom'?-1.5706:0;
    zoom=1;
  }
  function scale(f){zoom=Math.max(.58,Math.min(2.4,zoom*f));request();}
  function tilt(v){pitch=Math.max(-1.5706,Math.min(1.5706,v));request();}
  const gap=()=>{const [a,b]=pointers.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);};
  canvas.onpointerdown=e=>{turn(false);canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e);};
  canvas.onpointermove=e=>{
    const prev=pointers.get(e.pointerId);if(!prev)return;
    const oldGap=pointers.size===2?gap():0;pointers.set(e.pointerId,e);
    if(pointers.size===1){az-=(e.clientX-prev.clientX)*.011;tilt(pitch+(e.clientY-prev.clientY)*.009);}
    else if(oldGap>0)scale(gap()/oldGap);
  };
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>pointers.delete(e.pointerId);
  canvas.onwheel=e=>{if(compact&&!e.ctrlKey)return;e.preventDefault();scale(Math.exp(-e.deltaY*.001));};
  canvas.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'].includes(e.key))return;
    e.preventDefault();turn(false);
    if(e.key==='Home')reset();
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight')az+=e.key==='ArrowLeft'?-.22:.22;
    else if(e.key.startsWith('Arrow'))tilt(pitch+(e.key==='ArrowUp'?.16:-.16));
    else scale(e.key==='-'?.9:1.1);
    request();
  };
  const resizeWatch=new ResizeObserver(resize);
  const visibility=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;request();});
  function fail(){if(signal.aborted)return;turn(false);scene=null;canvas.remove();onChange({state:'failed'});}
  async function start(){
    if(!gl)throw Error('WebGL2 unavailable');
    canvas.addEventListener('webglcontextlost',fail,{signal});
    const res=await fetch(url,{signal}); if(!res.ok)throw Error(`HTTP ${res.status}`);
    const buffer=await res.arrayBuffer();if(signal.aborted)return;
    program=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,VERT],[gl.FRAGMENT_SHADER,FRAG]]){
      const shader=compile(gl,type,src);gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    for(const key of ['uMVP','uModel','uNormalMat','uBaseColor','uTex','uUseTex','uCamPos','uRoughness'])uniforms[key]=gl.getUniformLocation(program,key);
    const data=await buildPrims(gl,buffer);if(signal.aborted)return;
    scene=data;stage.append(canvas);resizeWatch.observe(stage);visibility.observe(stage);
    resize();draw();onChange({state:'ready'});
  }
  start().catch(err=>{if(!signal.aborted){console.warn(name,err.message);fail();}});
  return {
    rotate(){turn(!auto);},
    angles(keys){
      const saved=[az,pitch,zoom];
      // Match the square preview tiles, independent of the main canvas aspect and DPR.
      const edge=keys.length>1?640:900;
      try {
        canvas.width=canvas.height=edge;
        gl.viewport(0,0,edge,edge);
        return keys.map(key=>{
          setAngle(key);
          draw();return canvas.toDataURL('image/webp',.93);
        });
      } finally {[az,pitch,zoom]=saved;resize();draw();}
    },
    view(key){turn(false);if(key==='reset')reset();else setAngle(key);request();},
    save(){draw();const link=document.createElement('a');link.download=name+'.png';link.href=canvas.toDataURL();link.click();},
    destroy(){abort.abort();cancelAnimationFrame(frame);resizeWatch.disconnect();visibility.disconnect();
      gl?.getExtension('WEBGL_lose_context')?.loseContext();canvas.remove();scene=null;}
  };
}
