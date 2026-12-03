(() => {
  'use strict';
  const player = sessionStorage.getItem('tiktak-player') || new URLSearchParams(location.search).get('player');
  if (!player || player.trim().length < 2) { location.replace('index.html'); return; }
  sessionStorage.setItem('tiktak-player', player.trim().slice(0, 24));
  const $ = id => document.getElementById(id);
  const arena = $('arena');
  const state = { player: player.trim().slice(0, 24), level: 0, round: 0, score: 0, successes: 0, seconds: 150, running: true, challenge: null, used: [[], [], []], outcomes: [], timers: [], tick: null, locked: false };
  const pools = [
    [2.4, 2.8, 3.2, 3.6, 4.0, 4.4],
    [1.1, 1.25, 1.4, 1.55, 1.7, 1.85],
    [4.5, 4.2, 3.9, 3.6, 3.3, 3.0]
  ];
  const rand = (a,b) => Math.random() * (b-a) + a;
  const pick = arr => arr[Math.floor(Math.random()*arr.length)];
  const later = (fn, ms) => { const id = setTimeout(fn,ms); state.timers.push(id); return id; };
  const clean = () => { state.timers.forEach(clearTimeout); state.timers=[]; arena.replaceChildren(); };
  const text = (id,value) => { $(id).textContent=value; };
  const format = seconds => `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;
  const update = () => {
    text('global-time',format(state.seconds)); text('score',state.score);
    text('level-tag',`УРОВЕНЬ ${state.level+1} / 3`); text('round-tag',`ВОПРОС ${Math.min(state.round+1,4)} / 4`);
    for (let i=1;i<=3;i++) $('level-indicator-'+i).classList.toggle('active',i===state.level+1);
    $('progress').replaceChildren(...Array.from({length:4},(_,i)=>{const dot=document.createElement('span');if(i<state.round)dot.className=state.outcomes[i]?'good':'bad';return dot}));
  };
  const feedback = (message,good) => { const el=$('feedback');el.textContent=message;el.className='feedback '+(good?'good':'bad'); };
  const nextValue = () => {const options=pools[state.level].filter(v=>!state.used[state.level].includes(v));const value=pick(options);state.used[state.level].push(value);return value};
  const addGrid = () => {const grid=document.createElement('div');grid.className='arena-grid';arena.append(grid)};
  const place = (el,w=110,h=110) => {const r=arena.getBoundingClientRect();el.style.left=`${rand(15,Math.max(16,r.width-w-15))}px`;el.style.top=`${rand(15,Math.max(16,r.height-h-15))}px`};
  const finishRound = (correct, detail) => {
    if(state.locked || !state.running)return;
    state.locked=true; clean();
    const award = [100,150,200][state.level];
    if(correct){state.successes++;state.score+=award;feedback(`Верно! +${award} очков. ${detail}`,true)}
    else{state.score=Math.max(0,state.score-35);feedback(`Промах. −35 очков. ${detail}`,false)}
    state.outcomes.push(correct);state.round++; update();
    later(()=>{if(state.round>=4) endLevel();else startRound()},1250);
  };
  const startRound = () => {
    if(!state.running)return;
    clean();state.locked=false;feedback('',true);update();addGrid();
    const value=nextValue();state.challenge=value;
    if(state.level===0) levelOne(value);
    if(state.level===1) levelTwo(value);
    if(state.level===2) levelThree(value);
  };
  const levelOne = seconds => {
    text('challenge-title',`Останови время на ${seconds.toFixed(1)} сек.`);
    text('challenge-description','Нажми на движущуюся кнопку, когда секундомер покажет нужное время. Допуск ±0,45 сек.');
    const display=document.createElement('div');display.className='countdown';display.style.cssText='position:absolute;top:24px;left:28px;font-size:64px;z-index:1';display.textContent='0.0';arena.append(display);
    const target=document.createElement('button');target.type='button';target.className='game-target';target.textContent='СТОП';target.setAttribute('aria-label','Остановить секундомер');arena.append(target);place(target,125,125);
    const start=performance.now();
    const clock=setInterval(()=>{if(!state.running||state.locked){clearInterval(clock);return}display.textContent=((performance.now()-start)/1000).toFixed(1)},50);
    state.timers.push(clock);
    const moving=setInterval(()=>{if(!state.locked)place(target,125,125)},950);
    state.timers.push(moving);
    for(let i=0;i<5;i++){const d=document.createElement('span');d.className='distractor';d.textContent=pick(['✦','◌','⌁','✳']);place(d,35,35);arena.append(d)}
    target.addEventListener('click',()=>{const elapsed=(performance.now()-start)/1000;const diff=Math.abs(elapsed-seconds);finishRound(diff<=.45,`Отклонение: ${diff.toFixed(2)} сек.`)});
    later(()=>finishRound(false,'Время вышло.'),(seconds+1.6)*1000);
  };
  const levelTwo = limit => {
    text('challenge-title','Двойной клик по свету');
    text('challenge-description',`Дождись вспышки и дважды щёлкни по лампе за ${limit.toFixed(2)} сек. Ранний клик штрафуется.`);
    const lamp=document.createElement('button');lamp.type='button';lamp.className='lamp';lamp.textContent='💡';lamp.setAttribute('aria-label','Лампа');arena.append(lamp);place(lamp,110,110);
    const hint=document.createElement('span');hint.className='arena-sub';hint.style.cssText='position:absolute;bottom:24px;left:24px';hint.textContent='ЖДЁМ СИГНАЛ…';arena.append(hint);
    let litAt=0;
    lamp.addEventListener('dblclick',()=>{if(!litAt){finishRound(false,'Ты нажал до сигнала.');return}const reaction=(performance.now()-litAt)/1000;finishRound(reaction<=limit,`Реакция: ${reaction.toFixed(2)} сек.`)});
    later(()=>{if(state.locked)return;litAt=performance.now();lamp.classList.add('lit');hint.textContent='СЕЙЧАС! ДВОЙНОЙ КЛИК';later(()=>finishRound(false,'Лампа погасла.'),limit*1000)},rand(1500,3300));
  };
  const levelThree = limit => {
    text('challenge-title','Мышка спешит домой');
    text('challenge-description',`Перетащи мышку в норку за ${limit.toFixed(1)} сек. Положение каждый раз меняется.`);
    const mouse=document.createElement('div');mouse.className='mouse';mouse.textContent='🐭';mouse.setAttribute('role','img');mouse.setAttribute('aria-label','Мышка, перетащите к норке');
    const hole=document.createElement('div');hole.className='hole';hole.textContent='🕳️';hole.setAttribute('aria-label','Норка');
    arena.append(mouse,hole);place(mouse,90,90);place(hole,90,90);
    const r=arena.getBoundingClientRect();let mx=parseFloat(mouse.style.left),my=parseFloat(mouse.style.top),hx=parseFloat(hole.style.left),hy=parseFloat(hole.style.top);
    if(Math.hypot(mx-hx,my-hy)<r.width*.4){hx=Math.max(10,Math.min(r.width-100,r.width-mx-100));hy=Math.max(10,Math.min(r.height-100,r.height-my-100));hole.style.left=hx+'px';hole.style.top=hy+'px'}
    const line=document.createElement('div');line.className='trail';const dx=hx-mx,dy=hy-my;line.style.left=(mx+44)+'px';line.style.top=(my+44)+'px';line.style.width=Math.hypot(dx,dy)+'px';line.style.transform=`rotate(${Math.atan2(dy,dx)}rad)`;arena.insertBefore(line,mouse);
    const timer=document.createElement('div');timer.className='countdown';timer.style.cssText='position:absolute;right:24px;top:18px;font-size:45px';arena.append(timer);
    const start=performance.now();const countdown=setInterval(()=>{timer.textContent=Math.max(0,(limit-(performance.now()-start)/1000)).toFixed(1)},50);state.timers.push(countdown);
    let dragging=false,offsetX=0,offsetY=0;
    mouse.addEventListener('pointerdown',e=>{dragging=true;offsetX=e.clientX-mouse.getBoundingClientRect().left;offsetY=e.clientY-mouse.getBoundingClientRect().top;mouse.setPointerCapture(e.pointerId)});
    mouse.addEventListener('pointermove',e=>{if(!dragging||state.locked)return;const box=arena.getBoundingClientRect();mx=Math.max(0,Math.min(box.width-90,e.clientX-box.left-offsetX));my=Math.max(0,Math.min(box.height-90,e.clientY-box.top-offsetY));mouse.style.left=mx+'px';mouse.style.top=my+'px';if(Math.hypot(mx-hx,my-hy)<66)finishRound(true,'Мышка в норке!')});
    mouse.addEventListener('pointerup',()=>{dragging=false});mouse.addEventListener('pointercancel',()=>{dragging=false});
    later(()=>finishRound(false,'Мышка не успела.'),limit*1000);
  };
  const showModal = (eyebrow,title,description,button,action) => {text('transition-eyebrow',eyebrow);text('transition-title',title);text('transition-text',description);text('transition-button',button);$('transition').classList.remove('hidden');$('transition-button').onclick=action;$('transition-button').focus()};
  const endLevel = () => {
    clean();
    if(state.successes<2){endGame('Уровень не пройден','Для перехода нужно выполнить минимум 2 задания из 4. Попробуй ещё раз!');return}
    if(state.level===2){endGame('Все уровни пройдены','Отличная работа! Ты успел пройти все испытания.');return}
    showModal('УРОВЕНЬ ПРОЙДЕН',`Уровень ${state.level+1} завершён`,`${state.successes} из ${state.round} успешных заданий. Текущий счет: ${state.score}. Следующий уровень быстрее и приносит больше очков.`,'Следующий уровень →',()=>{state.level++;state.round=0;state.successes=0;state.outcomes=[];$('transition').classList.add('hidden');startRound()});
  };
  const endGame = (title,description) => {
    if(!state.running)return;state.running=false;clean();clearInterval(state.tick);
    const entry={name:state.player,score:state.score,level:state.level+1,completed:title==='Все уровни пройдены',date:new Date().toISOString(),reason:title};
    try{const old=JSON.parse(localStorage.getItem('tiktak-results')||'[]');const results=Array.isArray(old)?old:[];results.push(entry);localStorage.setItem('tiktak-results',JSON.stringify(results.slice(-100)))}catch(e){console.warn('Результат не удалось записать',e)}
    sessionStorage.setItem('tiktak-last-result',JSON.stringify(entry));
    showModal('ИГРА ЗАВЕРШЕНА',title,description+` Итог: ${state.score} очков.`,'Смотреть рейтинг →',()=>location.href='results.html');
  };
  $('finish-level').addEventListener('click',()=>{if(!state.running)return;if(state.successes>=2){endLevel()}else{endGame('Уровень завершён досрочно','Недостаточно правильных ответов для перехода дальше.')}});
  text('player-label',state.player);
  state.tick=setInterval(()=>{if(!state.running||!$('transition').classList.contains('hidden'))return;state.seconds--;update();if(state.seconds<=0)endGame('Время вышло','Общее время игры истекло.')},1000);
  startRound();
})();
