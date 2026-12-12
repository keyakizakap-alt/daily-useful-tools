"use strict";
const $=id=>document.getElementById(id);
const buttons=(id,fn)=> {
  const list=[...$(id).children];
  function choose(i){
    list.forEach((el,k)=>el.setAttribute("aria-pressed",k===i));
    fn(i);
  }
  list.forEach((el,i)=>el.onclick=()=>choose(i));
  choose(0);
  return choose;
};
function menu(open){
  $("nav").classList.toggle("open",open);
  $("menu").setAttribute("aria-expanded",open);
}
$("menu").onclick=()=>menu(!$("nav").classList.contains("open"));
$("nav").onclick=()=>menu(false);
document.addEventListener("keydown",e=>{if(e.key==="Escape")menu(false)});

// A small synth runs only after a gesture.
let audio,ambience;
function startAudio(){
  if(!window.AudioContext)return;
  audio??=new AudioContext();
  audio.resume();
  return audio;
}
[6,14,20,10,16,7].forEach((v,i)=>{
  const bar=document.createElement("u");
  bar.style.height=v+"px";
  bar.style.animationDelay=(-.18*i)+"s";
  $("sound").firstChild.append(bar);
});
$("sound").onclick=()=>{
  if(!startAudio())return;
  const t=audio.currentTime;
  if(ambience){
    ambience.volume.gain.setTargetAtTime(0,t,.1);
    ambience.notes.forEach(n=>n.stop(t+.6));
    ambience=null;
  }else{
    const volume=audio.createGain();
    volume.connect(audio.destination);
    volume.gain.setValueAtTime(0,t);
    volume.gain.linearRampToValueAtTime(.034,t+1.6);
    const notes=[110,164.81,220,220.32,329.63,493.88].map((v,i)=>{
      const osc=audio.createOscillator(),gain=audio.createGain();
      osc.frequency.value=v;
      gain.gain.value=1/(1+i*.48);
      osc.connect(gain).connect(volume);
      osc.start();return osc;
    });
    ambience={notes,volume};
  }
  $("sound").setAttribute("aria-pressed",!!ambience);
  $("sound").lastChild.textContent=ambience?"SOUND ON":"SOUND OFF";
};

// Demo 1. The audio clock and the drawn trajectory share a two-second timeline.
let frame,hit;
function drawBall(t){
  const h=(1-Math.abs(t-1))**2;
  $("ball").setAttribute("cx",24+196*t);
  $("ball").setAttribute("cy",30+136*h);
  $("shadow").setAttribute("cx",24+196*t);
  $("shadow").setAttribute("opacity",.17+h*.7);
  $("head").style.left=t*50+"%";
}
function stopBall(){
  cancelAnimationFrame(frame);
  if(hit)hit.stop();
  hit=null;frame=0;
  $("play").textContent="音付きで再生";
  drawBall(0);
}
function offset(){
  stopBall();
  const ms=+$("delay").value;
  const msg=ms?Math.abs(ms/1000)+"秒"+(ms>0?"遅い":"早い"):"ずれなし";
  $("offset").textContent=msg;
  $("tick").style.left=(50+ms/20)+"%";
  $("status").textContent=ms?"オレンジの線は効果音の位置です。着地より"+msg+"ので、音を"+(ms>0?"前":"後ろ")+"に移動します。":"着地と効果音が1秒の位置で重なりました。";
}
$("delay").oninput=offset;
$("sync").onclick=()=>{$("delay").value=0;offset()};
offset();
$("play").onclick=()=>{
  if(frame)return stopBall();
  if(!startAudio()){$("status").textContent="このブラウザでは音声を再生できません。";return}
  const start=audio.currentTime,t=start+1+$("delay").value/1000;
  const gain=audio.createGain();
  hit=audio.createOscillator();
  hit.frequency.setValueAtTime(380,t);
  hit.frequency.exponentialRampToValueAtTime(75,t+.13);
  gain.gain.setValueAtTime(.38,t);
  gain.gain.exponentialRampToValueAtTime(.001,t+.22);
  hit.connect(gain).connect(audio.destination);hit.start(t);hit.stop(t+.23);
  $("play").textContent="停止";
  function move(){
    const time=audio.currentTime-start;
    drawBall(Math.min(time,2));
    if(time<2)frame=requestAnimationFrame(move);
    else{hit=null;frame=0;$("play").textContent="もう一度再生"}
  }
  move();
};

// Demo 2. Use textContent for user-entered names, including in the export.
function cafe(){
  const box=$("preview");
  const [color,base]=[["#ffe3b0","#202546"],["#e2ffbc","#17473c"],["#671b20","#ffba89"]][$("theme").selectedIndex];
  box.style.color=color;box.style.background=base;
  box.innerHTML='<div><svg viewBox="0 0 120 90" aria-hidden="true"><circle cx="60" cy="36" r="32"/><path d="M4 63Q35 33 70 62T116 52M4 72Q35 42 70 71T116 61M4 81Q35 51 70 80T116 70M39 48Q60 23 81 51" /></svg><small>SPECIALTY COFFEE</small><h3></h3><p>一杯ずつ、丁寧に。自家焙煎のコーヒー。<br>OPEN 10:00 — 19:00（水曜定休）</p></div>';
  box.querySelector("h3").textContent=$("cafe").value.trim()||"Luna Coffee";
}
$("cafe").oninput=$("theme").onchange=cafe;
cafe();
$("save").onclick=()=>{
  const html='<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>自家焙煎カフェ</title><style>body{margin:0}#preview{display:grid;place-items:center;text-align:center;min-height:100svh;overflow-wrap:anywhere}svg{width:140px;fill:none;stroke:currentColor}small{display:block;letter-spacing:.2em;margin-top:20px}h3{font:normal clamp(40px,8vw,110px) Georgia;margin:20px}p{line-height:2;font:16px/2 sans-serif}</style><body>'+$("preview").outerHTML+'</body></html>';
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([html],{type:"text/html"}));
  link.download="cafe.html";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
};

// Demo 3. Plot profit on a common -100 to 150 scale.
function shop(){
  const sales=+$("sales").value,cost=+$("cost").value,net=sales-cost;
  $("salesVal").textContent=sales+"万円";
  $("costVal").textContent=cost+"万円";
  $("income").innerHTML=[30,net].map((n,i)=>'<div class="track">'+(i?"今月":"先月")+'<div style="background:linear-gradient(to right,#ffffff10 39.5%,#abc 39.5% 40%,#ffffff10 40%)"><i style="margin-left:'+(40+Math.min(n,0)*.4)+'%;width:'+Math.abs(n)*.4+'%;'+(n<0?'background:#ffa286':'')+'"></i></div><b>'+n+'万円</b></div>').join("");
  const delta=n=>n?Math.abs(n)+"万円"+(n>0?"増":"減"):"横ばい";
  $("reason").textContent="先月に比べ、売上は"+delta(sales-100)+"、費用は"+delta(cost-70)+"。利益は"+delta(net-30)+"です。"+(sales>100&&net<30?"売上の伸びを費用の増加が上回りました。":net<0?"費用が売上を上回り、赤字になりました。":"");
}
$("sales").oninput=$("cost").oninput=shop;
$("reset").onclick=()=>{$("sales").value=120;$("cost").value=100;shop()};
shop();

let copied;
const chooseDemo=buttons("demos",i=>{
  stopBall();
  document.querySelectorAll(".lab").forEach((el,k)=>el.hidden=k!==i);
  $("example").textContent=[
    "添付動画でボールが床に触れる時刻と、衝突音が聞こえる時刻を比べて。音を何秒ずらせば自然になる？ 推定の誤差も教えて。",
    "自家焙煎のカフェ「Luna Coffee」の紹介ページを作って。深夜の喫茶店の雰囲気で、営業時間は10時から19時、水曜定休。スマホでも読めるHTMLにして。",
    "先月は売上100万円、費用70万円、今月は売上120万円、費用100万円。利益の変化をグラフにして、次にどの費用を調べればよいか提案して。"
  ][i];
  $("copy").textContent="コピー";
});
document.querySelectorAll("[data-choice]").forEach(el=>el.onclick=()=>chooseDemo(+el.dataset.choice));
$("copy").onclick=async()=>{
  try{await navigator.clipboard.writeText($("example").textContent);$("copy").textContent="コピーしました"}
  catch{window.getSelection().selectAllChildren($("example"));$("copy").textContent="選択中・手動でコピー"}
  clearTimeout(copied);copied=setTimeout(()=>$("copy").textContent="コピー",2200);
};

// OpenAI launch table, Dec 11 2026. Values are in model order and USD per task.
const models=["GPT-6.3 Astra","Claude Opus 5.5","Claude Fable 5.2","Gemini 4 Neon"];
const tests=[
  ["Terminal-Bench 4.1","開発作業では、Astraが最高得点で費用も最小","コンピューター上でコマンドを使って課題を解くテストです。AstraとClaude Fableの差は1.5ポイントですが、1課題にかかった費用はAstraが約11分の1でした。",[67.3,65.8,65.8,61.2],[4.40,14.30,49.98,5.82]],
  ["Vals Index v2.3","専門業務の成績はAstra、費用の低さはGemini","専門知識を使う仕事のテストでは、AstraがGeminiを1.9ポイント上回りました。一方、Geminiの費用はAstraの半分以下です。",[71.7,68.6,70.4,69.8],[15.94,24.93,17.93,7.36]],
  ["AA Intelligence Index v5.0.2","総合力ではClaude Fableがわずかにリード","幅広い課題の結果をまとめた指標です。Claude FableがAstraを0.8点上回りました。Astraの費用は4モデルの中で最も低くなっています。",[64,59.1,64.8,61.5],[6.13,10.04,26.54,6.44]]
];
$("results").innerHTML=models.map(name=>'<div class="row"><span>'+name+'</span><div class="track"><div><i></i></div><b></b></div><span></span></div>').join("");
buttons("tasks",i=>{
  const [test,title,desc,scores,costs]=tests[i];
  $("summary").innerHTML="<h3>"+title+"</h3><p>"+desc+"</p>";
  $("unit").textContent=i===2?"総合スコア":"評価スコア";
  $("bench").textContent="評価名　"+test+"　｜　棒が長いほど高得点";
  [...$("results").children].forEach((row,j)=>{
    row.querySelector("i").style.width=scores[j]+"%";
    row.querySelector("b").textContent=scores[j].toFixed(1)+(i===2?"点":"%");
    row.lastChild.textContent="$"+costs[j].toFixed(2);
  });
});

// Decorative night sky and capability illustrations.
const reduce=matchMedia("(prefers-reduced-motion: reduce)");
let paused=reduce.matches,elapsed=0,prev=0,request;
const dots=Array.from({length:215},()=>[Math.random(),Math.random()*.79,Math.random()*6,Math.random()**3]);
function sky(c,w,h,t){
  for(const [x,y,a,r] of dots){
    c.globalAlpha=(.54+.45*Math.sin(t*1.3+a*5))*(1-.8*y);
    c.fillStyle="#d5efff";
    c.beginPath();c.arc(w*x,h*y,.45+r*1.12,0,7);c.fill();
  }
  for(let i=0;i<3;i++){
    const f=(t+3.75*i+.48)%11/1.75;
    if(f>1)continue;
    const x=w*([.31,.99,.81][i]-.2*f),y=h*([.07,.29,.02][i]+f*.18);
    const len=Math.min(140,w*.13);
    const g=c.createLinearGradient(x,y,x+len,y-len*.57);
    g.addColorStop(0,"#e2f6ff");g.addColorStop(.12,"#75baffaa");g.addColorStop(1,"#416dff00");
    c.globalAlpha=Math.sin(f*Math.PI)*.83;c.strokeStyle=g;c.lineWidth=1.2;
    c.beginPath();c.moveTo(x,y);c.lineTo(x+len,y-len*.57);c.stroke();
    c.beginPath();c.arc(x,y,1.5,0,7);c.fill();
  }
  if(!document.querySelector(".earth-scene").hidden)return;
  const x=w* .63,y=h*.74,r=h*.23;
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,"#b2d7ff");g.addColorStop(.33,"#377bff66");g.addColorStop(1,"#0066ff00");
  c.fillStyle=g;c.globalAlpha=.26+.17*Math.sin(t*1.4);c.fillRect(x-r,y-r,2*r,2*r);
}
function art(c,w,h,t,index){
  c.translate(w/2,h/2+7);
  const g=c.createLinearGradient(-w*.45,-54,w*.43,64);
  g.addColorStop(0,"#3460ff");g.addColorStop(.53,["#8cfcff","#bfabff","#64e5ff"][index]);g.addColorStop(1,"#414bff");
  c.strokeStyle=g;c.fillStyle=g;
  if(index===0){
    for(let j=0;j<44;j++){
      c.beginPath();
      for(let i=-155;i<=155;i+=2){
        let z=Math.exp(-i*i/8000);
        c.lineTo(i*w/340,z*(54*Math.sin(i/28+j*.08+t)+j*.65-14));
      }
      c.globalAlpha=.5;c.lineWidth=.85;c.stroke();
    }
  }else if(index===1){
    c.scale(.93,.93);c.transform(1,-.27,.37,.8,0,0);
    for(let j=0;j<3;j++){
      const x=-123+j*42,y=-85+j*26+5*Math.cos(t+j);
      c.beginPath();c.roundRect(x,y,166,117,13);
      c.globalAlpha=1;c.fillStyle="#0b1542";c.fill();
      c.globalAlpha=.15+j*.12;c.fillStyle=g;c.fill();
      c.globalAlpha=1;c.strokeStyle="#a7c4ff";c.stroke();
      c.fillStyle="#cfdfff";for(let k=0;k<3;k++){c.beginPath();c.arc(x+14+10*k,y+12,2.5,0,7);c.fill()}
      c.fillRect(x+12,y+25,142,1);
      if(j===2){c.fillRect(x+14,y+42,58,60);for(let k=0;k<4;k++)c.fillRect(x+85,y+47+k*14,60-k%2*18,4)}
    }
  }else{
    for(let j=0;j<7;j++){
      const x=-104+j*34,y=65-j*4,H=24+15*j+10*Math.sin(j+t);
      for(const [a,pts] of [[.85,[0,0,14,7,14,7-H,0,-H]],[.42,[14,7,28,0,28,-H,14,7-H]],[1,[0,-H,14,-7-H,28,-H,14,7-H]]]){
        c.beginPath();c.globalAlpha=a;
        for(let k=0;k<8;k+=2)c.lineTo(x+pts[k],y+pts[k+1]);
        c.closePath();c.fill();c.stroke();
      }
    }
  }
}
const scenes=new Map();
const visible=new Set();
function paint(targets=visible){
  for(const el of targets){
    const {c,w,h,ratio,index}=scenes.get(el);
    c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h);c.save();
    if(index===0)sky(c,w,h,elapsed);
    else art(c,w,h,elapsed,index-1);
    c.restore();
  }
}
const worlds=initWorlds(refresh);
function loop(now){
  if(now-prev>=32){
    elapsed+=Math.min(65,now-prev)/1000;
    prev=now;paint();worlds.draw(elapsed);
  }
  request=requestAnimationFrame(loop);
}
function refresh(){
  cancelAnimationFrame(request);paint();worlds.draw(elapsed);
  if(!paused&&(visible.size||worlds.visible.size)&&!document.hidden)request=requestAnimationFrame(loop);
}
const observe=new IntersectionObserver(entries=>{
  for(const entry of entries)entry.isIntersecting?visible.add(entry.target):visible.delete(entry.target);
  refresh();
});
function size(el){
  const s=scenes.get(el);
  s.ratio=Math.min(devicePixelRatio,1.6);
  s.w=el.clientWidth;s.h=el.clientHeight;
  el.width=s.w*s.ratio;el.height=s.h*s.ratio;paint([el]);
}
const resize=new ResizeObserver(entries=>{for(const e of entries)size(e.target);refresh()});
document.querySelectorAll("#stars, .cards canvas").forEach((el,index)=>{
  const c=el.getContext("2d");
  if(!c){el.hidden=true;return}
  scenes.set(el,{c,index});size(el);observe.observe(el);resize.observe(el);
});
function setMotion(off){
  paused=off;
  document.body.classList.toggle("still",off);
  $("pause").setAttribute("aria-label",off?"背景アニメーションを再生":"背景アニメーションを停止");
  $("pause").querySelector("svg").innerHTML=off?'<path fill="white" d="M6 4L19 12 6 20Z"/>':'<path d="M8 6v12M16 6v12" stroke-width="3"/>';
  refresh();
}
$("pause").onclick=()=>setMotion(!paused);
reduce.onchange=()=>setMotion(reduce.matches);
document.addEventListener("visibilitychange",refresh);
setMotion(paused);
