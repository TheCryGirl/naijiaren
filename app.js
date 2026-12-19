import { mountViewer } from './viewer.js';

const $ = (selector, root = document) => root.querySelector(selector);
const app = $('#app'), dialog = $('#lightbox');
const drawings = {
  heart:'M12 21 3.6 12.5C-2 6.3 6 0 12 6.4 18 0 26 6.3 20.4 12.5Z',
  moon:'M21.3 14A9.8 9.8 0 0 1 10 2.7 9.5 9.5 0 1 0 21.3 14Z',
  sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0Z',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  shuffle:'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3',
  cube:'m12 2 9 5v10l-9 5-9-5V7Zm0 20V12L3 7m9 5 9-5',
  left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',
  rotate:'M8 9 4 5l-3 4m3-4v8c0 8 15 9 17 0M10 4h5a6 6 0 0 1 6 6',
  expand:'M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6',
  camera:'M3 7h4l2-3h6l2 3h4v13H3Zm13 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  share:'M12 15V2m-5 5 5-5 5 5M5 11H3v10h18V11h-2',
};
const icon = key => `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${drawings[key]}"/></svg>`;
const esc = str => String(str ?? '').replace(/[&<>"']/g, s => `&#${s.charCodeAt(0)};`);
const storage = {
  read(key, fallback) {try{return JSON.parse(localStorage.getItem('nai:'+key)) ?? fallback;}catch{return fallback;}},
  write(key, value) {try{localStorage.setItem('nai:'+key, JSON.stringify(value));}catch{notify('此浏览器仅能在本次打开时保存偏好');}}
};
const favorites = new Set(storage.read('stars', []));
const filters = {query:'', kind:'all', layer:'', sort:'default'};
let people, images, models, viewer, timer, activePhotos, photoIndex, featured='naishu', gallerySlug='', galleryQuery='', galleryGif=false;
let returnY=0, previous='', returnHash='home';
const additions = ['naiyu','naifen','naizhu','naishi','naicha','sigma-naiwa'];
const modelIds = new Set(['nailong','naiwa','naidan','naishu','little-naiwa','naidou','dounai','naigou','naimao','naiji','naitu',...additions]);
const spellings = {'little-naiwa':'xiaonaiwa','sigma-naiwa':'xigemanaiwa'};
const bySlug = slug => people.find(c=>c.slug===slug);
const cover = c => c.model ? `posters/${c.slug}.webp` : c.photos[0].thumb;
// The original export labels five looping H.264 clips as GIFs with a .bin suffix.
function media(im){
  return im.kind==='gif'
    ? `<video src="${im.full.replace(/\.bin$/,'.mp4')}" poster="${im.thumb}" aria-label="${esc(im.title)}" autoplay muted playsinline loop controls></video>`
    : `<img src="${im.full}" alt="${esc(im.title)}">`;
}
const norm = str => str.toLowerCase().replace(/[\s_-]/g,'');
const alpha = c => `style="--tint:var(--t${c.index%6})"`;
function notify(text){$('#notice').textContent=text;clearTimeout(timer);timer=setTimeout(()=>$('#notice').textContent='',2600);}
function theme(dark){
  document.documentElement.classList.toggle('dark',dark);
  $('#theme').innerHTML=icon(dark?'sun':'moon');
  $('#theme').setAttribute('aria-label',dark?'切换浅色模式':'切换深色模式');
}
theme(storage.read('dark',false));
$('#theme').onclick=()=>{const dark=!document.documentElement.classList.contains('dark');theme(dark);storage.write('dark',dark);};
function heart(c){
  const saved=favorites.has(c.slug);
  return `<button class="heart" aria-pressed="${saved}" aria-label="${saved?'取消收藏':'收藏'}${c.name}" data-like="${c.slug}">${icon('heart')}</button>`;
}
function cards(list){
  return list.map(c=>`<article class="card" ${alpha(c)}><a href="#${c.slug}">
    <div class="cover ${c.model?'model':''}"><img loading="lazy" decoding="async" src="${cover(c)}" alt="">${c.model?`<span class="badge">${icon('cube')}3D</span>`:''}</div>
    <div class="label"><strong>${c.name}</strong><small>${c.photos.length} 张图片</small></div></a>${heart(c)}</article>`).join('');
}
function browse(){
  const term=norm(filters.query), needModel=term.includes('3d'), word=term.replaceAll('3d','');
  const list=people.filter(c=>(!needModel||c.model) && (!filters.layer||c.layer===filters.layer) &&
    (filters.kind!=='stars'||favorites.has(c.slug)) && (filters.kind!=='new'||additions.includes(c.slug)) && c.search.includes(word));
  if(filters.sort==='images')list.sort((a,b)=>b.photos.length-a.photos.length);
  if(filters.sort==='recent')list.sort((a,b)=>b.updated.localeCompare(a.updated));
  if(filters.sort==='rank')list.sort((a,b)=>a.rank-b.rank);
  $('#grid').innerHTML=cards(list)||empty(filters.kind==='stars'&&!favorites.size?'点角色旁边的爱心，就能把它收在这里。':'没找到相关角色，换个名字试试。');
  $('#result').textContent=`${list.length} 位角色`;
  for(const btn of app.querySelectorAll('[data-filter]'))btn.setAttribute('aria-pressed',btn.dataset.filter===filters.kind);
}
const empty = text=>`<div class="empty"><p>${text}</p><button data-clear>清空筛选</button></div>`;
const search = (value,placeholder)=>`<label class="search">${icon('search')}<input type="search" aria-label="${placeholder}" placeholder="${placeholder}" value="${esc(value)}"></label>`;
function home(){
  app.innerHTML=`<section class="hero"><div class="intro">
    <span class="eyebrow">非官方粉丝站</span><h1>奶家人<span>图鉴</span></h1>
    <p>评论区里见过的那些小黄东西，<br>你能叫出几个名字？</p>
    <div class="actions"><a href="#studio/${featured}" class="primary">${icon('cube')} 逛 3D 展厅</a><button data-random>${icon('shuffle')} 随机看看</button></div>
    <small>${models.length}/${people.length} 位角色支持 3D　·　${images.length} 张图片</small></div>
    <div id="feature"></div></section>
    <section id="catalog"><div class="between title"><h2>角色图鉴</h2>${search(filters.query,'搜名字、拼音或特征')}</div>
    <div class="between toolbar"><div class="choices">
    <button data-filter="all">全部</button><button data-filter="new">${icon('cube')} 新模型 · ${additions.length}</button><button data-filter="stars">${icon('heart')} 收藏</button></div>
    <div class="choices"><small id="result" role="status"></small><select id="layer" aria-label="按热度分组"><option value="">全部分组</option>${[...new Set(people.map(c=>c.layer))].map(x=>`<option>${x}</option>`).join('')}</select>
    <select id="sort" aria-label="排序"><option value="default">默认排序</option><option value="recent">最近收录</option><option value="images">图片最多</option><option value="rank">按热度</option></select></div></div>
    <div class="grid" id="grid"></div></section>`;
  $('#layer').value=filters.layer;$('#sort').value=filters.sort;
  $('#layer').onchange=e=>{filters.layer=e.target.value;browse();};
  $('#sort').onchange=e=>{filters.sort=e.target.value;browse();};
  $('input',app).oninput=e=>{filters.query=e.target.value;browse();};
  browse();feature();
}
function feature(){
  const c=bySlug(featured);
  $('.intro .primary').hash='studio/'+c.slug;
  $('#feature').innerHTML=`<div class="sparkles" aria-hidden="true"><i>✦</i><i>✧</i><i>✦</i></div>${stage(c,true)}
    <div class="stepper">${arrow(-1)}<a href="#${c.slug}">${c.name} ↗</a>${arrow(1)}</div>`;
  start(c,true);
}
function arrow(shift){return `<button data-shift="${shift}" aria-label="${shift<0?'上一位':'下一位'}">${icon(shift<0?'left':'right')}</button>`;}
const shifted=(array,c,n)=>array[(array.indexOf(c)+n+array.length)%array.length];
function stage(c,compact=false){
  if(!c.model)return `<div class="still" ${alpha(c)}>${media(c.photos[0])}<small>暂时还没有 3D 模型</small></div>`;
  return `<div class="viewer ${compact?'mini':''}" ${alpha(c)}>
    <div class="stage"><img class="poster" src="${cover(c)}" alt="${c.name}的模型预览"></div>
    <div class="loading" role="status">载入模型中…</div>
    ${compact?'':`<div class="tools">
      <button data-auto aria-pressed="false">${icon('rotate')}<span>旋转</span></button>
      <select aria-label="选择视角" data-view><option value="" disabled selected>视角</option>${Object.entries({front:'正面',left:'左侧',right:'右侧',back:'背面',top:'顶面',bottom:'底面'}).map(([key,val])=>`<option value="${key}">${val}</option>`).join('')}</select>
      <button data-reset>重置</button><button data-bg aria-label="切换背景" title="切换背景"><i></i></button>
      <button data-save aria-label="保存透明截图" title="保存透明截图">${icon('camera')}</button><button data-expand aria-label="全屏" title="全屏">${icon('expand')}</button>
    </div>`}</div>`;
}
function start(c,compact=false){
  viewer?.destroy();viewer=null;
  if(!c.model)return;
  const box=$('.viewer'), status=$('.loading',box), tools=$('.tools',box);
  delete box.dataset.state;
  if(tools)tools.hidden=true;
  const update=({state,auto})=>{
    if(state){
      box.dataset.state=state;
      if(state==='failed'){
        box.classList.remove('expanded');
        if(document.fullscreenElement===box)document.exitFullscreen().catch(()=>{});
      }
      if($('.study'))$('.study').hidden=state!=='ready';
      if(tools)tools.hidden=state!=='ready';
      status.innerHTML=state==='ready'?'拖动旋转':`预览图 · 3D 未载入 <button data-retry>重试</button>`;
    }
    if(tools&&auto!==undefined){$('[data-auto]',box).setAttribute('aria-pressed',auto);$('[data-auto] span',box).textContent=auto?'暂停':'旋转';}
  };
  viewer=mountViewer($('.stage',box),c.model,c.name,update,compact);
  box.onclick=async e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-retry')){status.textContent='重新加载中…';start(c,compact);}
    if(b.hasAttribute('data-auto'))viewer.rotate();
    if(b.hasAttribute('data-reset'))viewer.view('reset');
    if(b.hasAttribute('data-save'))viewer.save();
    if(b.hasAttribute('data-bg'))box.dataset.bg=((+box.dataset.bg||0)+1)%3;
    if(b.hasAttribute('data-expand')){
      if(document.fullscreenElement)await document.exitFullscreen();
      else if(box.classList.contains('expanded'))box.classList.remove('expanded');
      else try{await box.requestFullscreen();}catch{box.classList.add('expanded');}
    }
  };
  if(tools)$('[data-view]',box).onchange=e=>{viewer.view(e.target.value);e.target.value='';};
}
function studio(c){
  const pos=models.indexOf(c);
  app.innerHTML=`<div class="between title"><h1>3D 展厅</h1><small>${pos+1} / ${models.length}</small></div>
    <section class="studio"><div class="showcase">${stage(c)}</div><aside>
    <div class="between">${arrow(-1)}<h2><a href="#${c.slug}">${c.name} ↗</a></h2>${arrow(1)}</div>
    <div class="rail">${models.map(item=>`<a href="#studio/${item.slug}" aria-current="${item===c}" ${alpha(item)}><img src="${cover(item)}" alt="" decoding="async">${item.name}</a>`).join('')}</div>
    <p class="hint">拖动旋转，双指或滚轮缩放。点相机保存透明截图。</p></aside></section>`;
  start(c);
}
function photos(list){
  activePhotos=list;
  return list.map((im,i)=>`<button data-photo="${i}" class="photo" aria-label="查看大图：${esc(im.title)}"><img loading="lazy" src="${im.thumb}" alt="${esc(im.title)}">${im.kind==='gif'?'<span class="badge">动图</span>':''}</button>`).join('');
}
function gallery(){
  app.innerHTML=`<div class="between title"><h1>图片素材</h1>${search(galleryQuery,'搜角色或素材')}</div>
    <div class="toolbar choices"><select id="album" aria-label="按角色查看"><option value="">全部角色</option>${people.map(c=>`<option value="${c.slug}">${c.name}</option>`).join('')}</select>
    <button id="gif" aria-pressed="${galleryGif}">只看动图</button><small role="status" id="result"></small></div><div class="photos"></div>`;
  function filter(){
    const list=images.filter(im=>(!gallerySlug||im.slug===gallerySlug)&&(!galleryGif||im.kind==='gif')&&
      (norm(im.title+im.caption)+bySlug(im.slug).search).includes(norm(galleryQuery)));
    $('#result').textContent=`${list.length} 张图片`;$('.photos').innerHTML=photos(list)||empty('没有匹配的图片。');
  }
  $('#album').value=gallerySlug;$('#album').onchange=e=>{gallerySlug=e.target.value;filter();};
  $('input',app).oninput=e=>{galleryQuery=e.target.value;filter();};
  $('#gif').onclick=e=>{galleryGif=!galleryGif;e.currentTarget.setAttribute('aria-pressed',galleryGif);filter();};filter();
}
function detail(c){
  const related=people.filter(item=>item!==c).sort((a,b)=>score(b)-score(a)).slice(0,4);
  function score(other){return c.tags.filter(tag=>other.tags.includes(tag)).length+(c.story.includes(other.name)?3:0);}
  app.innerHTML=`<div class="between crumb"><a href="#home" data-return>← 返回图鉴</a><div class="choices">${arrow(-1)}<small>${c.index+1} / ${people.length}</small>${arrow(1)}</div></div>
    <article class="detail"><div class="identity"><div class="choices"><h1>${c.name}</h1>${heart(c)}</div><small>${esc(c.origin)} · ${c.photos.length} 张图片${c.model?`　<a href="#studio/${c.slug}">在展厅查看 ↗</a>`:''}</small></div>
      ${stage(c)}<div class="bio"><p>${esc(c.bio)}</p>${c.story?`<p>${esc(c.story)}</p>`:''}
      <div class="actions"><button class="primary" data-scroll>看图片素材 ↓</button><button data-share>${icon('share')} 分享</button></div>
      <details><summary>出处与补充</summary>${c.aliases?`<p>也叫：${esc(c.aliases)}</p>`:''}${c.notes?`<p>${esc(c.notes)}</p>`:''}<p>点开下方图片可查看各自的出处。${c.model?'<a href="#about">模型制作说明 ↗</a>':''}</p></details></div>
      ${c.model?`<section class="study" hidden><div class="choices"><button data-study="six" aria-expanded="false">查看六个角度</button><button data-study="compare" aria-expanded="false">和原图对比</button></div><div id="previews"></div></section>`:''}</article>
    <h2 id="albumTitle">${c.name}的图片素材</h2><div class="photos">${photos(c.photos)}</div>
    <h2>再认识几位</h2><div class="grid">${cards(related)}</div>`;
  start(c);
}
function study(c,button){
  const panel=$('#previews'), mode=button.dataset.study, open=button.getAttribute('aria-expanded')==='false';
  for(const b of app.querySelectorAll('[data-study]'))b.setAttribute('aria-expanded',open&&b===button);
  if(!open){panel.replaceChildren();return;}
  const names={front:'正面',left:'左侧',right:'右侧',back:'背面',top:'顶面',bottom:'底面'};
  const keys=mode==='six'?Object.keys(names):['front'];
  const shots=viewer.angles(keys), photo=c.photos[0];
  const figure=(content,caption)=>`<figure>${content}<figcaption>${caption}</figcaption></figure>`;
  panel.className=mode;
  panel.innerHTML=(mode==='compare'?figure(media(photo),`<a target="_blank" rel="noopener noreferrer" href="${esc(photo.source)}">图鉴原图 ↗</a>`):'')+
    shots.map((src,i)=>figure(`<img src="${src}" alt="${esc(c.name+names[keys[i]])}">`,'模型 · '+names[keys[i]])).join('');
  panel.scrollIntoView({block:'nearest'});
}
function about(){
  app.innerHTML=`<article class="about"><img src="posters/naishu.webp" alt="挥手的奶鼠"><h1>关于奶家人图鉴</h1>
    <p>有些表情包用了好久，也没搞清楚主角叫什么。这里把它们按角色放在一起，方便认脸、翻图、找出处。</p>
    <h2>图片从哪来？</h2><p>点开大图下方的「查看来源」，可以回到收录时的网页。站内图片数只统计这里的收藏，不代表全网数量。分组参考了粉丝讨论和公开资料，不是官方排名。</p>
    <h2>模型是怎么做的？</h2><p>模型制作：Maxwell。参考角色图片，在 Blender 里调整形状、配色和表情。部分模型用 AI 辅助编写建模脚本，网页展示的是轻量版。模型是粉丝作品，不代表官方设定。</p>
    <h2>发现标错了？</h2><p>欢迎附上角色名和出处，到 <a href="https://github.com/TheCryGirl/naijiaren/issues" target="_blank" rel="noopener noreferrer">GitHub 留言 ↗</a>。本站为非官方、非商业粉丝站，角色及图片权利归相应权利人所有。</p></article>`;
}
function lightbox(index){
  photoIndex=(index+activePhotos.length)%activePhotos.length;
  const im=activePhotos[photoIndex];
  $('#picture').innerHTML=media(im);
  const date=im.collected||im.series?.match(/\d{4}-\d{2}-\d{2}/)?.[0];
  const character=$('#album')?bySlug(im.slug):null;
  $('#caption').innerHTML=`<strong>${esc(im.title)}</strong>${im.caption?`<p>${esc(im.caption)}</p>`:''}<small>${photoIndex+1} / ${activePhotos.length}　${date?'收录于 '+esc(date)+'　':''}</small>${im.source?`<a href="${esc(im.source)}" target="_blank" rel="noopener noreferrer">查看来源 ↗</a>`:''}
    ${character?`<a class="character-link" href="#${character.slug}">${icon('cube')}认识${character.name} →</a>`:''}`;
  for(const b of dialog.querySelectorAll('[data-step]'))b.disabled=activePhotos.length<2;
  if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
}
dialog.onclick=e=>{if(e.target===dialog||e.target.id==='close')dialog.close();else if(e.target.dataset.step)lightbox(photoIndex+Number(e.target.dataset.step));};
dialog.onclose=()=>$('#picture').replaceChildren();
dialog.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight')lightbox(photoIndex+(e.key==='ArrowLeft'?-1:1));};
document.addEventListener('keydown',e=>{if(e.key==='Escape')$('.expanded')?.classList.remove('expanded');});
app.addEventListener('click',async e=>{
  const button=e.target.closest('button,a');if(!button)return;
  const data=button.dataset, [page,slug]=location.hash.slice(1).split('/');
  if(data.like){
    if(favorites.has(data.like))favorites.delete(data.like);else favorites.add(data.like);
    storage.write('stars',[...favorites]);
    if($('#grid')&&filters.kind==='stars')browse();
    else {button.outerHTML=heart(bySlug(data.like));$(`[data-like="${data.like}"]`)?.focus({preventScroll:true});}
  }else if(data.filter){filters.kind=data.filter;browse();}
  else if('clear' in data){
    if(page==='gallery'){galleryQuery=gallerySlug='';galleryGif=false;gallery();}
    else {filters.kind='all';filters.query=filters.layer='';$('input',app).value=$('#layer').value='';browse();}
  }else if(data.study)study(bySlug(page),button);
  else if('photo' in data)lightbox(Number(data.photo));
  else if('random' in data)location.hash=people[Math.floor(Math.random()*people.length)].slug;
  else if(data.shift){
    const n=Number(data.shift);
    if(page==='studio')location.hash='studio/'+shifted(models,bySlug(slug)||models[0],n).slug;
    else if(bySlug(page))location.hash=shifted(people,bySlug(page),n).slug;
    else {featured=shifted(models,bySlug(featured),n).slug;feature();}
  }else if('scroll' in data)$('#albumTitle').scrollIntoView();
  else if('share' in data){
    try{await navigator.clipboard.writeText(location.href);notify('已复制角色链接');}
    catch{prompt('复制角色链接',location.href);}
  }
});
function route(){
  if(dialog.open)dialog.close();viewer?.destroy();viewer=null;
  const hash=location.hash.slice(1)||'home', [page,slug]=hash.split('/');
  const c=bySlug(page),inDetail=!!bySlug(previous);
  if(c&&!inDetail){returnHash=previous.startsWith('studio')||previous==='gallery'?previous:'home';returnY=scrollY;}
  if(c)detail(c);
  else if(page==='studio')studio(models.find(m=>m.slug===slug)||models[0]);
  else if(page==='gallery')gallery();else if(page==='about')about();else home();
  if(c){
    const back=$('[data-return]');
    back.hash=returnHash;
    if(returnHash.startsWith('studio'))back.textContent='← 返回展厅';
    if(returnHash==='gallery')back.textContent='← 返回图库';
  }
  document.title=(c?.name||({studio:'3D 展厅',gallery:'图片素材',about:'关于本站'}[page]||'角色收藏'))+' · 奶家人图鉴';
  for(const link of document.querySelectorAll('nav a'))link.setAttribute('aria-current',link.hash.slice(1)===(c?'home':page)?'page':'false');
  window.scrollTo(0,inDetail&&hash===returnHash?returnY:0);previous=hash;
}
async function init(){
  const response=await fetch('./catalog.json');if(!response.ok)throw Error('目录加载失败');
  const data=await response.json();images=data.images;
  people=data.characters.map((c,index)=>{
    const photos=images.filter(im=>im.slug===c.slug);
    const updated=photos.map(im=>im.collected||im.series?.match(/\d{4}-\d{2}-\d{2}/)?.[0]||'').sort().at(-1);
    const model=modelIds.has(c.slug)?`assets/${c.slug==='nailong'?'235':c.slug}.glb`:null;
    const extra={naishu:'大耳朵',naitu:'大耳朵',dounai:'头发',naigou:'大耳朵'};
    const terms=[c.name,c.slug,spellings[c.slug],c.aliases,c.bio,extra[c.slug],...c.tags];
    return {...c,index,photos,model,updated,rank:['源头','顶流','中坚','冷门'].indexOf(c.layer),search:norm(terms.join(' '))};
  });
  models=people.filter(c=>c.model);history.scrollRestoration='manual';window.addEventListener('hashchange',route);route();
}
init().catch(error=>{console.error(error);app.innerHTML='<p>图鉴没能加载。<a href="">重新打开</a></p>';});
