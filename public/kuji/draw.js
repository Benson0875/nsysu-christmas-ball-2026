const $ = id => document.getElementById(id);
const key = 'nsysu-kuji-2026';
const letter = i => String.fromCharCode(65 + i);
const total = prizes => prizes.reduce((n,p) => n+p.count,0);
let pool, busy = false, editing = false, lastClick = -Infinity;
const setup = $('setup'), modal = $('modal');
const fields = Array.from({length:26}, (_,i) => {
  $('types').add(new Option(i+1,i+1));
  const row = document.createElement('div');
  row.className = 'row';
  row.innerHTML = `<b>${letter(i)} 賞</b><input aria-label="${letter(i)} 賞名稱" maxlength="24" placeholder="選填"><input aria-label="${letter(i)} 賞張數" type="number" min="1" max="9999" required value="${[1,3,6,10,20,30][i]||1}">`;
  return row;
});
function values(){
  return [...$('fields').children].map(row => ({
    name:row.children[1].value.trim(), count:row.children[2].valueAsNumber
  }));
}
function sum(){ $('sum').textContent = total(values()) || '—'; }
function resize(){
  $('fields').replaceChildren(...fields.slice(0,Number($('types').value)));
  sum();
}
function configure(){
  editing = true;
  $('types').value = pool?.prizes.length ?? 6;
  pool?.prizes.forEach(({name,count},i)=>{
    fields[i].children[1].value = name;
    fields[i].children[2].value = count;
  });
  resize();
  $('cancel').hidden = !pool;
  setup.hidden = false;
  $('board').hidden = $('controls').hidden = $('edit').hidden = true;
  $('scene').className = '';
}
$('types').onchange = resize;
setup.oninput = sum;
$('edit').onclick = configure;
$('cancel').onclick = () => render();
function ask(title,detail,label,action){
  $('question').textContent = title;
  $('detail').textContent = detail;
  $('choices').replaceChildren();
  $('confirm').hidden = !action;
  $('confirm').textContent = label;
  $('confirm').onclick = async () => {
    $('confirm').disabled = $('back').disabled = true;
    await action();
    $('confirm').disabled = $('back').disabled = false;
    modal.close();
  };
  if(!modal.open) modal.showModal();
  $('back').focus();
}
modal.oncancel = event => { if(busy) event.preventDefault(); };
$('back').onclick = () => modal.close();
function fail(){
  $('error').textContent = '無法讀寫獎池，操作已停止。請確認瀏覽器允許儲存網站資料，再重新整理。';
  document.querySelector('main').inert = true;
}
function read(){ return JSON.parse(localStorage.getItem(key)); }
// Commit before the first frame. A refresh must reveal the same prize.
async function save(next,animate=false){
  if(busy) return;
  busy = true;
  try {
    await navigator.locks.request(key,()=>{
      if(JSON.stringify(read()) !== JSON.stringify(pool)){
        location.reload();
        return;
      }
      localStorage.setItem(key,JSON.stringify(next));
      pool = next;
    });
  } catch { fail(); return; }
  if(pool !== next) return;
  if(animate && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    $('scene').className = 'playing';
    for(const b of document.querySelectorAll('#controls button,#edit,#wall button')) b.disabled = true;
    showTicket(pool.draws.at(-1));
    $('result').setAttribute('aria-hidden','true');
    await new Promise(resolve=>setTimeout(resolve,3600));
  }
  busy = false;
  render();
}
window.addEventListener('storage',e=>{if(e.key===key || !e.key) location.reload();});
setup.onsubmit = e=>{
  e.preventDefault();
  const start = ()=>save({prizes:values(),draws:[],serial:0});
  if(pool?.draws.length) ask('開啟新獎池？','這會清除原本所有已抽獎券，無法復原。','清除並開始',start);
  else start();
};
function pick(n){
  const limit = 2**32 - 2**32 % n;
  let x;
  do { x = crypto.getRandomValues(new Uint32Array(1))[0]; } while(x>=limit);
  return x%n;
}
function groups(){
  const rows = pool.prizes.map(()=>[]);
  for(const ticket of pool.draws) rows[ticket.i].push(ticket);
  return rows;
}
function draw(animate){
  const left = total(pool.prizes)-pool.draws.length;
  if(!left || busy || editing || performance.now()-lastClick<400) return;
  lastClick = performance.now();
  let offset = pick(left);
  const rows = groups();
  const i = pool.prizes.findIndex((p,j)=>(offset -= p.count-rows[j].length)<0);
  const serial = pool.serial+1;
  save({...pool,draws:[...pool.draws,{i,serial}],serial},animate);
}
$('skip').onclick = ()=>draw(false);
$('draw').onclick = ()=>draw(true);
function button(parent,text,action,label){
  const b = document.createElement('button');
  b.textContent = text;
  b.setAttribute('aria-label',label);
  b.onclick = action;
  parent.append(b);
}
function stub(parent,t){
  const name = letter(t.i)+' 賞';
  button(parent,'#'+t.serial,()=>{
    if(!busy) ask('放回 '+name+'？','第 '+t.serial+' 張獎券會從牆上取下，重新加入獎池。','確認放回',()=>{
      return save({...pool,draws:pool.draws.filter(d=>d.serial!==t.serial)});
    });
  },'放回 '+name+' 第 '+t.serial+' 張');
}
function showTicket(latest){
  $('result').replaceChildren();
  if(latest){
    const rank = document.createElement('strong'), name = document.createElement('span');
    rank.textContent = letter(latest.i)+' 賞';
    name.textContent = pool.prizes[latest.i].name;
    $('result').append('第 '+latest.serial+' 抽',rank,name);
  }
}
function render(){
  editing = false;
  setup.hidden = true;
  $('board').hidden = $('controls').hidden = $('edit').hidden = $('edit').disabled = false;
  const {prizes,draws} = pool, n = total(prizes), left = n-draws.length;
  $('totals').textContent = `已抽 ${draws.length} / ${n}　剩 ${left} 張`;
  $('progress').max = n;
  $('progress').value = draws.length;
  $('draw').disabled = $('skip').disabled = !left;
  $('draw').textContent = left ? '抽取' : '已抽完';
  const latest = draws.at(-1)?.serial === pool.serial ? draws.at(-1) : null;
  $('scene').className = latest ? 'revealed' : '';
  $('result').removeAttribute('aria-hidden');
  showTicket(latest);
  const wall = $('wall'), scroll = wall.scrollTop;
  wall.replaceChildren();
  groups().forEach((tickets,i)=>{
    const {name,count} = prizes[i], drawn = tickets.length;
    const row = document.createElement('article');
    row.innerHTML = `<div><b>${letter(i)} 賞</b><span></span><em>${count===drawn?'已抽完':'剩 '+(count-drawn)+' 張'}</em></div><div class="stubs"></div>`;
    row.querySelector('span').textContent = name;
    const slots = row.lastChild;
    if(count>20){
      button(slots,`已抽 ${drawn} / ${count}`,()=>{
        ask(letter(i)+' 賞','選取要放回的獎券','',null);
        for(const ticket of tickets.slice().reverse()) stub($('choices'),ticket);
      },letter(i)+' 賞已抽 '+drawn+' / '+count);
      slots.firstChild.disabled = !drawn;
    } else {
      for(const ticket of tickets) stub(slots,ticket);
      for(let j=drawn;j<count;j++) slots.append(document.createElement('i'));
    }
    if(!name) row.querySelector('span').remove();
    wall.append(row);
  });
  wall.scrollTop = scroll;
  if(latest && latest.serial===pool.serial){
    const row = wall.children[latest.i];
    row.className = 'current';
    const delta = row.getBoundingClientRect().top-wall.getBoundingClientRect().top;
    if(delta<0 || delta+row.offsetHeight>wall.clientHeight) wall.scrollTop += delta;
  }
}
$('screen').hidden = !document.fullscreenEnabled;
$('screen').onclick = ()=> document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
try { pool = read(); pool ? render() : configure(); } catch { fail(); }
