/* Sword basics: renders window.SWORD_LESSONS and plays each clip between its start and end time
   with the YouTube IFrame API (privacy-enhanced host). Players load only when tapped. */
(function(){
const L=window.SWORD_LESSONS||[];
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// lesson text may hold <b>…</b> only: escape everything, then restore that one tag
const rich=s=>esc(s).replace(/&lt;(\/?)b&gt;/g,'<$1b>');
const mmss=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');

// Full screen keeps our buttons: the whole clip (video + controls) goes full screen.
// Where the browser refuses (iPhone, some TV and in-app browsers), the clip fills the window instead.
const fsEl=()=>document.fullscreenElement||document.webkitFullscreenElement||document.querySelector('.clip.big');
function setBig(clip,on){clip.classList.toggle('big',on);document.documentElement.classList.toggle('has-big',on);fullLabel();}
function fullLabel(){document.querySelectorAll('.clip [data-act="full"]').forEach(b=>{const c=b.closest('.clip'),on=c===(document.fullscreenElement||document.webkitFullscreenElement)||c.classList.contains('big');b.textContent=on?'Exit full screen':'Full screen';b.setAttribute('aria-pressed',String(on));});}
function onFs(){if(document.fullscreenElement||document.webkitFullscreenElement)document.querySelectorAll('.clip.big').forEach(c=>setBig(c,false));fullLabel();}
document.addEventListener('fullscreenchange',onFs);document.addEventListener('webkitfullscreenchange',onFs);
function toggleFull(clip){
  const real=document.fullscreenElement||document.webkitFullscreenElement;
  if(real){(document.exitFullscreen||document.webkitExitFullscreen).call(document);return;}
  if(clip.classList.contains('big')){setBig(clip,false);return;}
  const f=clip.requestFullscreen||clip.webkitRequestFullscreen;
  if(!f){setBig(clip,true);return;}
  const isReal=()=>document.fullscreenElement||document.webkitFullscreenElement;
  try{const r=f.call(clip);if(r&&r.catch)r.catch(()=>{if(!isReal())setBig(clip,true);});}catch(e){setBig(clip,true);return;}
  setTimeout(()=>{if(!isReal()&&!clip.classList.contains('big'))setBig(clip,true);},900); // some browsers ignore the request silently
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const b=document.querySelector('.clip.big');if(b)setBig(b,false);}});
function clipHtml(v,li,vi){
  const [id,st,label,dur,end]=v;
  const yt='https://www.youtube.com/watch?v='+encodeURIComponent(id)+'&t='+st+'s';
  return '<div class="clip" data-l="'+li+'" data-v="'+vi+'">'+
    '<div class="clip-label"><span>'+esc(label)+'</span><span>'+esc(dur)+' · '+mmss(st)+' to '+mmss(end||st)+'</span></div>'+
    '<div class="screen"><button class="poster" type="button" aria-label="Play: '+esc(label)+'">'+
      '<img loading="lazy" alt="" src="https://i.ytimg.com/vi/'+encodeURIComponent(id)+'/hqdefault.jpg"><span class="t">'+esc(dur)+'</span></button></div>'+
    '<div class="ctrl"><span class="sp" role="group" aria-label="Speed">'+
      ['1','0.75','0.5'].map(r=>'<button type="button" data-rate="'+r+'" aria-pressed="'+(r==='1')+'" disabled>'+r+'x</button>').join('')+
    '</span><button type="button" data-act="loop" aria-pressed="false" disabled>Loop</button>'+
    '<button type="button" data-act="replay" disabled>Replay</button>'+
    '<button type="button" data-act="full" aria-pressed="false" disabled>Full screen</button>'+
    '<a href="'+yt+'" target="_blank" rel="noopener">Open on YouTube</a></div></div>';
}

function render(){
  if(!L.length){$('#lessons').innerHTML='<p class="muted">The lessons did not load. Reload the page.</p>';return;}
  $('#chips').innerHTML=L.map((l,i)=>'<a href="#'+esc(l.id)+'">'+(i+1)+'. '+esc(l.short||l.t)+'</a>').join('');
  $('#lessons').innerHTML=L.map((l,i)=>{
    const wk=(typeof l.week==='string'?'Weeks ':'Week ')+esc(l.week);
    return '<section class="lesson" id="'+esc(l.id)+'">'+
      '<div class="lesson-head"><span class="num">'+String(i+1).padStart(2,'0')+'</span><h2>'+esc(l.t)+'</h2>'+
        (l.zh?'<span class="zh">'+esc(l.zh)+'</span>':'')+'<span class="wk">'+wk+'</span></div>'+
      '<p class="what">'+rich(l.what)+'</p>'+
      (l.grip?'<p class="note"><b>Grip.</b> '+rich(l.grip)+'</p>':'')+
      '<div class="lesson-body"><div class="clips">'+(l.vids||[]).map((v,vi)=>clipHtml(v,i,vi)).join('')+'</div><div class="lesson-text">'+
      (l.steps&&l.steps.length?'<p class="lbl">Steps</p><ol class="steps">'+l.steps.map(s=>'<li>'+rich(s)+'</li>').join('')+'</ol>':'')+
      (l.sides?'<p class="note"><b>Sides.</b> '+rich(l.sides)+'</p>':'')+
      (l.watch&&l.watch.length?'<p class="lbl">Watch out for</p><ul class="watch">'+l.watch.map(s=>'<li>'+rich(s)+'</li>').join('')+'</ul>':'')+
      (l.practice?'<p class="note"><b>Practice.</b> '+rich(l.practice)+'</p>':'')+
    '</div></div></section>';
  }).join('');
}

// ---- YouTube IFrame API, loaded on first tap
let apiP=null;
function api(){
  if(apiP)return apiP;
  apiP=new Promise((res,rej)=>{
    if(window.YT&&window.YT.Player)return res(window.YT);
    const prev=window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady=()=>{if(prev)try{prev();}catch(e){} res(window.YT);};
    const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.async=true;
    s.onerror=()=>{apiP=null;rej(new Error('api'));};
    document.head.appendChild(s);
  });
  return apiP;
}
const players=new Map(); // clip element -> {p, st, end, id, rate, loop}
window.swordPlayers=players; // for checking playback from the console

function stopOthers(keep){players.forEach((o,el)=>{if(el!==keep&&o.p&&o.p.pauseVideo)try{o.p.pauseVideo();}catch(e){}});}

function restart(o){
  try{o.p.loadVideoById({videoId:o.id,startSeconds:o.st,endSeconds:o.end});}catch(e){}
}

let active=null;
async function start(clip){
  active=clip;
  const l=L[+clip.dataset.l],v=l&&l.vids[+clip.dataset.v];if(!v)return;
  const [id,st,,,end]=v;
  const screen=clip.querySelector('.screen');
  const o={id,st,end:end||undefined,rate:1,loop:false,p:null};
  players.set(clip,o);
  let YT;
  try{YT=await api();}
  catch(e){window.open('https://www.youtube.com/watch?v='+id+'&t='+st+'s','_blank','noopener');players.delete(clip);return;}
  const host=document.createElement('div');screen.innerHTML='';screen.appendChild(host);
  o.p=new YT.Player(host,{
    host:'https://www.youtube-nocookie.com',videoId:id,
    playerVars:{start:st,end:end||undefined,rel:0,playsinline:1,modestbranding:1,autoplay:1},
    events:{
      onReady:e=>{clip.querySelectorAll('.ctrl button').forEach(b=>b.disabled=false);try{e.target.playVideo();}catch(_){}},
      onStateChange:e=>{
        if(e.data===1){stopOthers(clip);try{o.p.setPlaybackRate(o.rate);}catch(_){}}
        if(e.data===0&&o.loop)restart(o);
      }
    }
  });
}

document.addEventListener('click',e=>{
  const poster=e.target.closest('.poster');
  if(poster){start(poster.closest('.clip'));return;}
  const b=e.target.closest('.ctrl button');if(!b||b.disabled)return;
  const clip=b.closest('.clip'),o=players.get(clip);if(!o||!o.p)return;
  active=clip;
  if(b.dataset.act==='full'){toggleFull(clip);return;}
  if(b.dataset.rate){
    o.rate=+b.dataset.rate;
    try{o.p.setPlaybackRate(o.rate);}catch(_){}
    clip.querySelectorAll('[data-rate]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
  }else if(b.dataset.act==='loop'){
    o.loop=!o.loop;b.setAttribute('aria-pressed',String(o.loop));
  }else if(b.dataset.act==='replay'){
    restart(o);
  }
});

// keys for computer and TV: Space play/pause, R replay, L loop, 1 2 3 speed, F full screen
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const tg=e.target; if(tg&&(/^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName)||tg.isContentEditable))return;
  const k=e.key.toLowerCase(); if(!/^( |k|r|l|f|1|2|3)$/.test(k))return;
  const clip=active||fsEl(); if(!clip)return;
  const o=players.get(clip);
  if(k===' '||k==='k'){
    if(tg&&tg.closest&&tg.closest('button')&&k===' ')return; // let Space press a focused button
    e.preventDefault();
    if(!o||!o.p){start(clip);return;}
    try{o.p.getPlayerState()===1?o.p.pauseVideo():o.p.playVideo();}catch(_){}
    return;
  }
  if(k==='f'){e.preventDefault();toggleFull(clip);return;}
  if(!o||!o.p)return;
  const sel=k==='r'?'[data-act="replay"]':k==='l'?'[data-act="loop"]':'[data-rate="'+({'1':'1','2':'0.75','3':'0.5'}[k])+'"]';
  const btn=clip.querySelector(sel); if(btn&&!btn.disabled){e.preventDefault();btn.click();}
});
function renderForm(){
  const F=window.SWORD_FORM_VIDS, box=$('#form32'); if(!F||!box) return;
  const parts=F.parts||[];
  // clips reuse the same player code: register them as extra pseudo-lessons
  const base=L.length;
  const all=[{vids:F.demos}].concat(parts);
  all.forEach(x=>L.push({vids:x.vids}));
  const clip=(x,i)=>x.vids.map((v,vi)=>clipHtml(v,base+i,vi)).join('');
  let h='<div class="form-head"><p class="kick2">After the basics</p><h2 id="form32h">The 32-posture form</h2><p class="what">'+esc(F.intro)+'</p><p class="muted small">'+esc(F.teacher)+'</p>'+
    '<div class="clips">'+clip(all[0],0)+'</div></div>';
  (F.sections||[]).forEach((sec,si)=>{
    const ps=parts.map((p,i)=>[p,i]).filter(([p])=>p.sec===si); if(!ps.length) return;
    h+='<h3 class="sec">'+esc(sec)+'</h3>';
    h+=ps.map(([p,i])=>'<details class="lesson pos" id="f-'+esc(p.id)+'"><summary><span class="num">'+(p.n?String(p.n).padStart(2,'0'):'·')+'</span><span><b>'+esc(p.en)+'</b><span class="zh">'+esc(p.py)+'</span></span></summary>'+
      '<div class="clips">'+clip(p,i+1)+'</div></details>').join('');
  });
  box.innerHTML=h;
  $('#chips').insertAdjacentHTML('beforeend','<a href="#form32">32 form</a>');
}
render();
renderForm();
try{if(matchMedia('(hover:hover) and (pointer:fine)').matches||innerWidth>=1100){const k=document.getElementById('keys');if(k)k.hidden=false;}}catch(e){}
if(location.hash){const id=decodeURIComponent(location.hash.slice(1)),t=document.getElementById(id);if(t){if(t.tagName==='DETAILS')t.open=true;t.scrollIntoView();}}
})();
