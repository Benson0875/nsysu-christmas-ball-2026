const $ = id => document.getElementById(id);
const firstBall = 401;
const key = 'nsysu-christmas-2026-bingo-v1-' + firstBall;
let game;
let busy = false;
let failed = false;
let clearShelfTimer;
let resetSnapshot;
let returnChoice;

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
  clearTimeout(clearShelfTimer);
  const hold = (game?.shelfUntil ?? 0) - Date.now();
  showParked(game?.pending || hold > 0 ? current : []);
  if (!game?.pending && hold > 0) clearShelfTimer = setTimeout(() => showParked([]), hold);
  $('reset').disabled = locked || !game;
  $('remaining').textContent = left;
  $('range').textContent = $('total').validity.valid ? firstBall + '–' + (firstBall + $('total').valueAsNumber - 1) : '—';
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
  if (document.querySelector('details').open) renderHistory();
  $('status').textContent = failed ? '無法讀取或保存進度，請先檢查瀏覽器儲存空間並重新開啟。'
    : game?.pending ? '開獎中…' : left === 0 ? '球池已抽完。' : '';
}

function renderHistory() {
  const rounds = game?.rounds ?? [];
  $('history').replaceChildren(...rounds.map((numbers,round) => {
    const group = document.createElement('section');
    const heading = document.createElement('h3');
    heading.textContent = '第 ' + (round+1) + ' 輪';
    group.append(heading);
    numbers.forEach((number,index) => {
      const button = document.createElement('button');
      const returned = game.returned?.[round + '/' + index];
      button.type = 'button';
      button.textContent = returned ? number + ' 已放回' : number;
      button.disabled = Boolean(returned || busy || failed || game.pending);
      button.onclick = () => {
        returnChoice = {round,index,number,snapshot:JSON.stringify(game)};
        $('returnWarning').textContent = '將第 ' + (round+1) + ' 輪的 ' + number + ' 號放回球池？放回後可能再次抽中。';
        $('returnDialog').showModal();
      };
      group.append(button);
    });
    return group;
  }));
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
      if (action === 'return') {
        const {round,index,number,snapshot} = returnChoice;
        const entry = round + '/' + index;
        if (!game || game.pending || JSON.stringify(game) !== snapshot ||
            game.rounds[round]?.[index] !== number || game.returned?.[entry] || game.pool.includes(number)) return;
        game.returned ??= {};
        game.returned[entry] = true;
        game.pool.push(number);
        save();
        return;
      }
      if (action === 'reset') {
        if (!game || game.pending || JSON.stringify(game) !== resetSnapshot) return;
        localStorage.removeItem(key);
        game = null;
        document.querySelector('form').reset();
        return;
      }
      if (!game?.pending) {
        if (action === 'resume') return;
        const total = game?.total ?? Number($('total').value);
        const amount = action === 'extra' ? 1 : Number($('count').value);
        if (!Number.isInteger(total) || total < 1 || total > 10000 ||
            !Number.isInteger(amount) || amount < 1 || amount > (game?.pool.length ?? total)) return;
        if (!game) game = {total, pool:Array.from({length:total}, (_,i) => firstBall + i), rounds:[], pending:0};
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
        if (!game.pending) game.shelfUntil = Date.now() + 1800;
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
document.querySelector('details').addEventListener('toggle', renderHistory);
$('cancelReturn').addEventListener('click', () => $('returnDialog').close());
$('confirmReturn').addEventListener('click', () => {
  $('returnDialog').close();
  draw('return');
});
$('reset').addEventListener('click', () => {
  resetSnapshot = JSON.stringify(game);
  $('resetDialog').showModal();
});
$('cancelReset').addEventListener('click', () => $('resetDialog').close());
$('confirmReset').addEventListener('click', () => {
  $('resetDialog').close();
  draw('reset');
});
window.addEventListener('storage', event => {
  if (event.key !== key) return;
  if ($('returnDialog').open) $('returnDialog').close();
  if ($('resetDialog').open) $('resetDialog').close();
  if (event.newValue === null) document.querySelector('form').reset();
  draw('resume');
});
window.addEventListener('pageshow', () => draw('resume'));
