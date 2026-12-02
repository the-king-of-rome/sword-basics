/* Sword basics: renders window.SWORD_LESSONS and plays each clip between its start and end time
   with the YouTube IFrame API (privacy-enhanced host). Players load only when tapped. */
(function(){
const L=window.SWORD_LESSONS||[];
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// lesson text may hold <b>…</b> only: escape everything, then restore that one tag
const rich=s=>esc(s).replace(/&lt;(\/?)b&gt;/g,'<$1b>');
const mmss=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');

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
      '<div class="clips">'+(l.vids||[]).map((v,vi)=>clipHtml(v,i,vi)).join('')+'</div>'+
      (l.steps&&l.steps.length?'<p class="lbl">Steps</p><ol class="steps">'+l.steps.map(s=>'<li>'+rich(s)+'</li>').join('')+'</ol>':'')+
      (l.sides?'<p class="note"><b>Sides.</b> '+rich(l.sides)+'</p>':'')+
      (l.watch&&l.watch.length?'<p class="lbl">Watch out for</p><ul class="watch">'+l.watch.map(s=>'<li>'+rich(s)+'</li>').join('')+'</ul>':'')+
      (l.practice?'<p class="note"><b>Practice.</b> '+rich(l.practice)+'</p>':'')+
    '</section>';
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

async function start(clip){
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
if(location.hash){const id=decodeURIComponent(location.hash.slice(1)),t=document.getElementById(id);if(t){if(t.tagName==='DETAILS')t.open=true;t.scrollIntoView();}}
})();
