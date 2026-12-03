import { melody } from './melody.js';

const insects = [
  {
    name: 'コオロギ', note: 'ド', color: '#a9d5a3', shadow: '#5c936b',
    ink: '#254c34', light: '#e1f3b6',
    art: [
      '....#.......#..', '.....#.....#...', '......#...#....',
      '..##...###.....', '..#####+#.##...', '..#++++++###...',
      '...######.##...', '..##..##..#....', '.##..##...##...',
      '....#.......#..',
    ],
  },
  {
    name: 'バッタ', note: 'レ', color: '#efda90', shadow: '#aa9147',
    ink: '#5e5427', light: '#fff1b0',
    art: [
      '..........#.#..', '...........#...', '..........###..',
      '.........##.#..', '......#######..', '.####++++++#...',
      '...########....', '.....##.##.....', '...###...##....',
      '..##.......##..',
    ],
  },
  {
    name: 'ミツバチ', note: 'ミ', color: '#f4b79a', shadow: '#b97a60',
    ink: '#65381f', light: '#fff3c7',
    art: [
      '.........#..#..', '....++....##...', '...++++.####...',
      '...++++####.#..', '..##++######...',
      '.##+#++#++##...', '.##+#++#++#....',
      '..###+####.....', '....####.......', '...............',
    ],
  },
  {
    name: 'キリギリス', note: 'ファ', color: '#cbd996', shadow: '#85984c',
    ink: '#41512b', light: '#f1edbc',
    art: [
      '...#.......#...', '....#.....#....', '.....#...#.....',
      '......###......', '.....#####.....', '....##+++##....',
      '...##+++++##...', '...#+++++++#...', '..##++###++##..',
      '...###...###...',
    ],
  },
  {
    name: 'セミ', note: 'ソ', color: '#a3cee0', shadow: '#5a8aa1',
    ink: '#254b5a', light: '#e5f8ee',
    art: [
      '.....#...#.....', '.....#####.....', '....##.#.##....',
      '.....#####.....', '....++###++....', '...+++#.#+++...',
      '..++#+###++#+..', '..++#++#++#++..', '.++#++...++#++.',
      '..###.....###..',
    ],
  },
  {
    name: 'カミキリムシ', note: 'ラ', color: '#c8b8e5', shadow: '#8773ab',
    ink: '#4b355d', light: '#f4d9ee',
    art: [
      '..##.......##..', '....#.....#....', '.....#...#.....',
      '......###......', '...#########...', '....#++#++#....',
      '...##+#++###...', '....#++#++#....', '...##++#++##...',
      '.....#####.....',
    ],
  },
];

const score = document.querySelector('#score');
const count = document.querySelector('#count');
const progress = document.querySelector('#progress');
const status = document.querySelector('#status');
const restart = document.querySelector('#restart');
const modeButtons = [...document.querySelectorAll('[data-mode]')];
const padGrid = document.querySelector('#pads');
const pads = insects.map(createPad);
const padSounds = insects.map((_, index) => createSound(`${index + 1}.mp3`, 'auto'));
const song = createSound('kirakiraboshi.mp3', 'metadata');
const autoStopped = '演奏を止めました。「自動演奏」で最初から聴けます。';
const autoError = '再生できませんでした。もう一度「自動演奏」を押してください。';
const flashTimers = new WeakMap();
let mode = 'free';
let position = 0;
let playback;

function createPad(insect, index) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'pad';
  button.style.setProperty('--pad', insect.color);
  button.style.setProperty('--shadow', insect.shadow);
  button.setAttribute('aria-keyshortcuts', String(index + 1));
  button.innerHTML = `
    <kbd aria-hidden="true">${index + 1}</kbd>
    <span class="cue" aria-hidden="true">ここ！</span>
    <canvas width="15" height="10" aria-hidden="true"></canvas>
    <span class="pad-name">${insect.name}</span>
    <span class="pad-note">${insect.note}</span>`;

  const art = button.querySelector('canvas').getContext('2d');
  if (art) {
    insect.art.forEach((row, y) => {
      [...row].forEach((pixel, x) => {
        if (pixel === '.') return;
        art.fillStyle = pixel === '#' ? insect.ink : insect.light;
        art.fillRect(x, y, 1, 1);
      });
    });
  }

  padGrid.append(button);
  button.addEventListener('click', () => hitPad(index));
  return button;
}

function createSound(file, preload) {
  const sound = new Audio();
  sound.preload = preload;
  sound.src = new URL(`./audio/${file}`, import.meta.url).href;
  return sound;
}

async function playSound(sound) {
  const session = navigator.audioSession;
  if (session && session.type !== 'playback') {
    try {
      session.type = 'playback';
    } catch {
      // Native media playback also works on browsers without an audio session override.
    }
  }
  // Seeking back to zero while restarting a short clip can leave WebKit paused.
  if (sound.currentTime > 0 || !sound.paused) sound.load();
  await sound.play();
}

function flashPad(index) {
  const pad = pads[index];
  clearTimeout(flashTimers.get(pad));
  pad.classList.add('is-playing');
  flashTimers.set(pad, setTimeout(() => pad.classList.remove('is-playing'), 155));
}

function renderProgress() {
  count.textContent = `${position} / ${melody.length}`;
  progress.value = position;
  const next = mode === 'guide' ? melody[position]?.pad : undefined;
  pads.forEach((pad, index) => pad.classList.toggle('is-next', index === next));
}

function showNext() {
  const next = melody[position];
  status.textContent = next
    ? `光っている「${insects[next.pad].name}」をタップ！`
    : '最後まで弾けたね！「最初から」で、もう一度。';
}

function hitPad(index) {
  if (playback) return;
  flashPad(index);
  const playedMode = mode;
  playSound(padSounds[index]).catch(error => {
    if (error.name !== 'AbortError' && mode === playedMode && !playback) {
      status.textContent = '再生できませんでした。もう一度タップしてみてね。';
    }
  });
  if (mode !== 'guide' || position === melody.length) return;
  if (melody[position].pad !== index) {
    status.textContent = `もう一度、光っている「${insects[melody[position].pad].name}」をタップ！`;
    return;
  }
  position++;
  renderProgress();
  showNext();
}

function stopAuto(message) {
  const run = playback;
  if (!run) return;
  playback = undefined;
  cancelAnimationFrame(run.frame);
  song.pause();
  for (const pad of pads) {
    pad.removeAttribute('aria-disabled');
    pad.classList.remove('is-playing');
  }
  modeButtons[2].textContent = '自動演奏';
  status.textContent = message;
}

async function startAuto() {
  const run = {};
  playback = run;
  pads.forEach(pad => pad.setAttribute('aria-disabled', 'true'));
  modeButtons[2].textContent = '演奏を停止';
  status.textContent = '演奏の準備中…';
  padSounds.forEach(sound => sound.pause());
  try {
    await playSound(song);
    if (playback !== run) return;
    status.textContent = '虫たちが演奏中♪';

    function followBeat() {
      if (playback !== run) return;
      const now = song.currentTime;
      let nextPosition = position;
      while (nextPosition < melody.length && now >= melody[nextPosition].time) nextPosition++;
      if (nextPosition !== position) {
        position = nextPosition;
        flashPad(melody[position - 1].pad);
        renderProgress();
      }
      run.frame = requestAnimationFrame(followBeat);
    }
    run.frame = requestAnimationFrame(followBeat);
  } catch {
    if (playback === run) stopAuto(autoError);
  }
}

function selectMode(next) {
  if (next === 'auto' && playback) {
    stopAuto(autoStopped);
    return;
  }
  stopAuto('');
  mode = next;
  position = 0;
  pads.forEach(pad => pad.classList.remove('is-playing'));
  score.hidden = mode === 'free';
  restart.hidden = mode !== 'guide';
  modeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
  renderProgress();
  if (mode === 'guide') showNext();
  if (mode === 'auto') void startAuto();
  if (mode === 'free') status.textContent = '好きなパッドをタップして、音を鳴らしてみよう。';
}

progress.max = melody.length;
modeButtons.forEach(button => button.addEventListener('click', () => selectMode(button.dataset.mode)));
restart.addEventListener('click', () => selectMode('guide'));
song.addEventListener('ended', () => {
  if (!playback || !song.ended) return;
  position = melody.length;
  renderProgress();
  stopAuto('演奏が終わりました。「自動演奏」で、もう一度聴けます。');
});
song.addEventListener('error', () => {
  if (playback) stopAuto(autoError);
});
song.addEventListener('pause', () => {
  if (playback && song.paused && !song.ended) stopAuto(autoStopped);
});
document.addEventListener('keydown', event => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || !/^[1-6]$/.test(event.key)) return;
  hitPad(Number(event.key) - 1);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopAuto(autoStopped);
});
