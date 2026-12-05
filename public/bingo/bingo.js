const $ = id => document.getElementById(id);
const key = 'nsysu-christmas-2026-bingo-v1';
let game;
let busy = false;
let failed = false;

function load() {
  const saved = localStorage.getItem(key);
  game = saved === null ? null : JSON.parse(saved);
}

function render() {
  const rounds = game?.rounds ?? [];
  const current = rounds.at(-1) ?? [];
  if (game) $('total').value = game.total;
  const left = game?.pool.length ?? Number($('total').value);
  const locked = failed || busy || Boolean(game?.pending);
  $('poster').hidden = rounds.length > 0;
  document.querySelector('.scene').hidden = !rounds.length;
  $('remaining').textContent = left;
  $('total').disabled = locked || Boolean(game);
  $('count').disabled = locked || left === 0;
  $('count').max = left;
  $('start').disabled = locked || left === 0;
  $('extra').disabled = locked || !rounds.length || left === 0;
  $('latest').textContent = current.at(-1) ?? '—';
  $('roundTitle').textContent = rounds.length ? '第 ' + rounds.length + ' 輪開獎號碼' : '本輪號碼';
  $('results').replaceChildren(...current.map(number => {
    const ball = document.createElement('span');
    ball.className = 'ball';
    ball.textContent = number;
    return ball;
  }));
  $('results').classList.toggle('complete', Boolean(current.length && !game.pending));
  $('history').replaceChildren(...rounds.slice(0,-1).map((numbers,i) => {
    const line = document.createElement('p');
    line.textContent = '第 ' + (i+1) + ' 輪　' + numbers.join('、');
    return line;
  }));
  $('status').textContent = failed ? '無法讀取或保存進度，請先檢查瀏覽器儲存空間並重新開啟。'
    : game?.pending ? '開獎中…' : left === 0 ? '球池已抽完。' : '';
}

function save() {
  localStorage.setItem(key, JSON.stringify(game));
  render();
}

function randomIndex(length) {
  const limit = 2 ** 32 - (2 ** 32 % length);
  const sample = new Uint32Array(1);
  do { crypto.getRandomValues(sample); } while (sample[0] >= limit);
  return sample[0] % length;
}

// A tab holds the lock through the last reveal. A reopened tab can finish a pending draw.
async function draw(action) {
  if (busy || failed) return;
  busy = true;
  try {
    await navigator.locks.request(key, {ifAvailable:true}, async lock => {
      load();
      render();
      if (!lock) return;
      if (!game?.pending) {
        if (action === 'resume') return;
        const total = game?.total ?? Number($('total').value);
        const amount = action === 'extra' ? 1 : Number($('count').value);
        if (!Number.isInteger(total) || total < 1 || total > 10000 ||
            !Number.isInteger(amount) || amount < 1 || amount > (game?.pool.length ?? total)) return;
        if (!game) game = {total, pool:Array.from({length:total}, (_,i) => i+1), rounds:[], pending:0};
        if (action === 'round') game.rounds.push([]);
        game.pending = amount;
        save();
      }

      while (game.pending > 0) {
        // Reserve the visual result before it leaves the cage, including after a reload.
        if (game.rolling == null) {
          game.rolling = game.pool[randomIndex(game.pool.length)];
          save();
        }
        rollMachine(game.rolling);
        await new Promise(resolve => setTimeout(resolve, 1000));
        const index = game.pool.indexOf(game.rolling);
        if (index < 0) throw new Error('Reserved ball missing from pool');
        const [ball] = game.pool.splice(index, 1);
        delete game.rolling;
        game.rounds.at(-1).push(ball);
        game.pending--;
        save();
      }
    });
  } catch {
    failed = true;
    try { load(); } catch { game = null; }
  } finally {
    busy = false;
    stopMachine();
    render();
  }
}

$('total').addEventListener('input', render);
document.querySelector('form').addEventListener('submit', event => {
  event.preventDefault();
  draw('round');
});
$('extra').addEventListener('click', () => draw('extra'));
window.addEventListener('storage', event => {
  if (event.key === key) draw('resume');
});
window.addEventListener('pageshow', () => draw('resume'));
