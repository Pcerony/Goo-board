const insects = [
  {
    name: '蟋蟀', note: 'Do', midi: 72, color: '#a9d5a3', shadow: '#5c936b',
    ink: '#254c34', light: '#e1f3b6', type: 'sine', partial: 3, overtone: 0.24,
    duration: 0.26, pulses: [0, 0.088, 0.176], pulseLength: 0.075, shimmer: 28,
    art: [
      '....#.......#..', '.....#.....#...', '......#...#....',
      '..##...###.....', '..#####+#.##...', '..#++++++###...',
      '...######.##...', '..##..##..#....', '.##..##...##...',
      '....#.......#..',
    ],
  },
  {
    name: '蝗虫', note: 'Re', midi: 74, color: '#efda90', shadow: '#aa9147',
    ink: '#5e5427', light: '#fff1b0', type: 'triangle', partial: 5, overtone: 0.19,
    duration: 0.21, pulses: [0, 0.023, 0.075], pulseLength: 0.073, shimmer: 61,
    art: [
      '..........#.#..', '...........#...', '..........###..',
      '.........##.#..', '......#######..', '.####++++++#...',
      '...########....', '.....##.##.....', '...###...##....',
      '..##.......##..',
    ],
  },
  {
    name: '蜜蜂', note: 'Mi', midi: 76, color: '#f4b79a', shadow: '#b97a60',
    ink: '#65381f', light: '#fff3c7', type: 'triangle', partial: 2, overtone: 0.22,
    duration: 0.32, pulses: [0], pulseLength: 0.32, shimmer: 34,
    art: [
      '.........#..#..', '....++....##...', '...++++.####...',
      '...++++####.#..', '..##++######...',
      '.##+#++#++##...', '.##+#++#++#....',
      '..###+####.....', '....####.......', '...............',
    ],
  },
  {
    name: '螽斯', note: 'Fa', midi: 77, color: '#cbd996', shadow: '#85984c',
    ink: '#41512b', light: '#f1edbc', type: 'sine', partial: 6, overtone: 0.18,
    duration: 0.24, pulses: [0, 0.045, 0.09, 0.175], pulseLength: 0.052, shimmer: 76,
    art: [
      '...#.......#...', '....#.....#....', '.....#...#.....',
      '......###......', '.....#####.....', '....##+++##....',
      '...##+++++##...', '...#+++++++#...', '..##++###++##..',
      '...###...###...',
    ],
  },
  {
    name: '蝉', note: 'Sol', midi: 79, color: '#a3cee0', shadow: '#5a8aa1',
    ink: '#254b5a', light: '#e5f8ee', type: 'triangle', partial: 4, overtone: 0.20,
    duration: 0.31, pulses: [0, 0.04, 0.08], pulseLength: 0.23, shimmer: 48,
    art: [
      '.....#...#.....', '.....#####.....', '....##.#.##....',
      '.....#####.....', '....++###++....', '...+++#.#+++...',
      '..++#+###++#+..', '..++#++#++#++..', '.++#++...++#++.',
      '..###.....###..',
    ],
  },
  {
    name: '天牛', note: 'La', midi: 81, color: '#c8b8e5', shadow: '#8773ab',
    ink: '#4b355d', light: '#f4d9ee', type: 'sine', partial: 2, overtone: 0.31,
    duration: 0.25, pulses: [0, 0.115], pulseLength: 0.10, shimmer: 53,
    art: [
      '..##.......##..', '....#.....#....', '.....#...#.....',
      '......###......', '...#########...', '....#++#++#....',
      '...##+#++###...', '....#++#++#....', '...##++#++##...',
      '.....#####.....',
    ],
  },
];

// Each line lasts eight beats. Its last note is held for two beats.
const melody = [
  [0, 0, 4, 4, 5, 5, 4],
  [3, 3, 2, 2, 1, 1, 0],
  [4, 4, 3, 3, 2, 2, 1],
  [4, 4, 3, 3, 2, 2, 1],
  [0, 0, 4, 4, 5, 5, 4],
  [3, 3, 2, 2, 1, 1, 0],
].flatMap(line => line.map((pad, index) => ({ pad, beats: index === line.length - 1 ? 2 : 1 })));

const beatLength = 0.4;
const score = document.querySelector('#score');
const count = document.querySelector('#count');
const progress = document.querySelector('#progress');
const status = document.querySelector('#status');
const restart = document.querySelector('#restart');
const modeButtons = [...document.querySelectorAll('[data-mode]')];
const padGrid = document.querySelector('#pads');
const pads = insects.map(createPad);
const flashTimers = new WeakMap();
let mode = 'free';
let position = 0;
let audioContext;
let output;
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
    <span class="cue" aria-hidden="true">下一拍</span>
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

async function enableAudio() {
  if (!audioContext) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) throw new Error('Web Audio is unavailable');
    audioContext = new Audio();
    output = audioContext.createDynamicsCompressor();
    output.connect(audioContext.destination);
  }
  if (audioContext.state !== 'running') await audioContext.resume();
  return audioContext;
}

function playNote(index, start, destination, lengthScale = 1) {
  const insect = insects[index];
  const context = audioContext;
  const pitch = 440 * 2 ** ((insect.midi - 69) / 12);
  const end = start + insect.duration * lengthScale;
  const fundamental = context.createOscillator();
  const overtone = context.createOscillator();
  const toneMix = context.createGain();
  const envelope = context.createGain();
  const flutter = context.createOscillator();
  const flutterDepth = context.createGain();
  const texture = context.createGain();

  fundamental.type = insect.type;
  fundamental.frequency.value = pitch;
  overtone.frequency.setValueAtTime(pitch * insect.partial * 1.018, start);
  overtone.frequency.exponentialRampToValueAtTime(pitch * insect.partial, end);
  toneMix.gain.value = insect.overtone;
  flutter.frequency.value = insect.shimmer;
  flutterDepth.gain.value = 0.22;
  texture.gain.value = 0.78;
  flutter.connect(flutterDepth).connect(texture.gain);
  fundamental.connect(texture);
  overtone.connect(toneMix).connect(texture);
  texture.connect(envelope).connect(destination);
  envelope.gain.setValueAtTime(0.0001, start);

  for (let i = 0; i < insect.pulses.length; i++) {
    const offset = insect.pulses[i];
    const from = start + offset * lengthScale;
    const until = start + Math.min(
      offset + insect.pulseLength,
      insect.pulses[i + 1] ?? insect.duration,
      insect.duration,
    ) * lengthScale;
    envelope.gain.setValueAtTime(0.0001, from);
    envelope.gain.linearRampToValueAtTime(0.24, from + 0.007);
    envelope.gain.exponentialRampToValueAtTime(0.0001, until);
  }

  for (const oscillator of [fundamental, overtone, flutter]) {
    oscillator.start(start);
    oscillator.stop(end + 0.01);
  }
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
    ? `下一拍，点「${insects[next.pad].name}」。`
    : '弹完啦！点「重来」再弹一次。';
}

function hitPad(index) {
  if (playback) return;
  flashPad(index);
  const playedMode = mode;
  enableAudio().then(context => {
    if (mode === playedMode && !playback) playNote(index, context.currentTime, output);
  }).catch(() => {
    if (mode === playedMode) status.textContent = '暂时无法出声，请再点一次试试。';
  });
  if (mode !== 'guide' || position === melody.length) return;
  if (melody[position].pad !== index) {
    status.textContent = `再试一次，找亮起的「${insects[melody[position].pad].name}」。`;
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
  // Disconnecting the song's output silences every scheduled note immediately.
  run.bus?.disconnect();
  for (const pad of pads) {
    pad.removeAttribute('aria-disabled');
    pad.classList.remove('is-playing');
  }
  modeButtons[2].textContent = '自动播放';
  status.textContent = message;
}

async function startAuto() {
  const run = {};
  playback = run;
  pads.forEach(pad => pad.setAttribute('aria-disabled', 'true'));
  modeButtons[2].textContent = '停止播放';
  status.textContent = '正在准备播放…';
  try {
    const context = await enableAudio();
    if (playback !== run) return;
    run.bus = context.createGain();
    run.bus.connect(output);
    const start = context.currentTime + 0.07;
    let beat = 0;
    const times = melody.map(({ pad, beats }) => {
      const time = start + beat * beatLength;
      playNote(pad, time, run.bus, beats === 2 ? 1.65 : 1);
      beat += beats;
      return time;
    });
    const end = start + beat * beatLength;
    status.textContent = '虫鸣乐团正在演奏。';

    function followBeat() {
      if (playback !== run) return;
      const now = context.currentTime;
      if (now >= end) {
        stopAuto('演奏结束。点「自动播放」可以再听一次。');
        return;
      }
      let nextPosition = position;
      while (nextPosition < times.length && now >= times[nextPosition]) nextPosition++;
      if (nextPosition !== position) {
        position = nextPosition;
        flashPad(melody[position - 1].pad);
        renderProgress();
      }
      run.frame = requestAnimationFrame(followBeat);
    }
    run.frame = requestAnimationFrame(followBeat);
  } catch {
    if (playback === run) stopAuto('暂时无法出声，请再点一次「自动播放」。');
  }
}

function selectMode(next) {
  if (next === 'auto' && playback) {
    stopAuto('已停止。点「自动播放」可从头播放。');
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
  if (mode === 'free') status.textContent = '点任意打击板，试试它的声音。';
}

progress.max = melody.length;
modeButtons.forEach(button => button.addEventListener('click', () => selectMode(button.dataset.mode)));
restart.addEventListener('click', () => selectMode('guide'));
document.addEventListener('keydown', event => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || !/^[1-6]$/.test(event.key)) return;
  hitPad(Number(event.key) - 1);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopAuto('播放已停止。点「自动播放」可从头播放。');
});
