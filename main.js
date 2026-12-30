// '동작 줄이기'를 켠 사용자에게는 영상을 멈추고 포스터 이미지만 보여준다.
const video = document.querySelector('.intro__video');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// 질문들 제목 뒤의 이름. 타이핑하듯 나오고, Claude와 GPT 사이는 지우고 다시 치며 바뀐다.
const TYPE_DURATION = 650; // 지우기와 치기를 합친 시간(ms)
let speaker = '';
let speakerTimer = 0;
let lastAnswerTop = Infinity; // 답 화면이 올라오는 중인지 내려가는 중인지 가린다.
function setSpeaker(next) {
  if (next === speaker) return;
  speaker = next;
  const who = document.querySelector('.asks__who');
  clearTimeout(speakerTimer);
  who.classList.remove('is-typing');

  if (!next || reducedMotion.matches) {
    who.textContent = next;
    return;
  }

  who.classList.add('is-typing');
  const interval = TYPE_DURATION / (who.textContent.length + next.length);
  const step = () => {
    const now = who.textContent;
    if (now === speaker) {
      who.classList.remove('is-typing');
      return;
    }
    const erasing = !speaker.startsWith(now);
    who.textContent = erasing ? now.slice(0, -1) : speaker.slice(0, now.length + 1);
    speakerTimer = setTimeout(step, interval);
  };
  speakerTimer = setTimeout(step, 0);
}

function syncVideo() {
  if (reducedMotion.matches) {
    video.pause();
  } else {
    // 저전력 모드 등으로 자동재생이 막히면 포스터가 그대로 남는다.
    video.play().catch(() => {});
  }
}

reducedMotion.addEventListener('change', syncVideo);
syncVideo();

// 말풍선 안 영상은 보일 때만 재생한다.
const askVideo = document.querySelector('.ask__video');
new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting && !reducedMotion.matches) askVideo.play().catch(() => {});
  else askVideo.pause();
}).observe(askVideo);

// ---------- 흰색 디더링 점 패턴 ----------
// 농도 25% 부근의 얼룩을 4×4 격자로 디더링한다. 옅은 곳은 점이 빠지고,
// 진한 곳은 대각선으로 이어지다가 덩어리로 뭉친다.
const PATTERN = {
  cell: 1.5,        // 점 한 칸의 크기(px). 1920×1080보다 큰 화면에서는 비례해 커진다
  density: 0.25,    // 평균 농도. 0.25면 가로세로 한 칸씩 건너뛴 격자
  variation: 0.24,  // 클수록 빠진 점과 대각선이 많아진다
  clusters: 0.55,   // 클수록 뭉친 덩어리가 많아진다
};
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

const canvas = document.querySelector('.intro__pattern');

// 좌표마다 항상 같은 값이 나오는 난수라, 창 크기를 바꿔도 무늬가 튀지 않는다.
function hash(x, y, seed) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothNoise(x, y, seed) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = (x - x0) ** 2 * (3 - 2 * (x - x0));
  const fy = (y - y0) ** 2 * (3 - 2 * (y - y0));
  const top = hash(x0, y0, seed) * (1 - fx) + hash(x0 + 1, y0, seed) * fx;
  const bottom = hash(x0, y0 + 1, seed) * (1 - fx) + hash(x0 + 1, y0 + 1, seed) * fx;
  return top * (1 - fy) + bottom * fy;
}

// 점 크기는 화면(첫 장) 크기를 따른다. 그래서 작은 칸에 입혀도 첫 화면과 점 크기가 같다.
function drawPattern(canvas) {
  const { clientWidth, clientHeight } = canvas.parentElement;
  const intro = document.querySelector('.intro');
  const scale = Math.min(intro.clientWidth / 1920, intro.clientHeight / 1080);
  // 기기 픽셀에 딱 맞춰야 작은 점이 번지지 않는다.
  const ratio = window.devicePixelRatio || 1;
  const cell = Math.max(1, Math.round(PATTERN.cell * Math.max(1, scale) * ratio)) / ratio;
  const cols = Math.ceil(clientWidth / cell);
  const rows = Math.ceil(clientHeight / cell);
  if (!cols || !rows || (canvas.width === cols && canvas.height === rows && canvas.dataset.cell === String(cell))) return;

  canvas.width = cols;
  canvas.height = rows;
  canvas.dataset.cell = cell;
  canvas.style.width = `${cols * cell}px`;
  canvas.style.height = `${rows * cell}px`;

  const context = canvas.getContext('2d');
  const image = context.createImageData(cols, rows);
  image.data.fill(255);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const tone = PATTERN.density
        + (smoothNoise(x / 5, y / 5, 1) - 0.5) * PATTERN.variation
        + smoothNoise(x / 9, y / 9, 2) ** 10 * PATTERN.clusters;
      const threshold = (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16;
      image.data[(y * cols + x) * 4 + 3] = tone > threshold ? 255 : 0;
    }
  }
  context.putImageData(image, 0, 0);
}

for (const target of [canvas, document.querySelector('.ask__pattern')]) {
  new ResizeObserver(() => drawPattern(target)).observe(target.parentElement);
  drawPattern(target);
}

// ---------- 신경망 그림 ----------
// 원과 선을 SVG로 직접 그린다. 등장할 때 왼쪽 층부터 차례로 이어지고, 다 이어지면
// 파란 신호가 입력층에서 출력층으로 흐르고(순전파), 답이 나오면 빨간 신호가 같은 길을
// 거꾸로 돌아간다(역전파). 움직임과 시간은 style.css의 .net__*에 있다.
// 스크립트가 꺼져 있으면 원래 이미지(network.png)가 보인다.
const NETWORK = {
  radius: 13.5,
  // 좌표는 원래 그림(823×410)에서 잰 값
  layers: [
    { x: 64, top: 83, gap: 41.7, count: 8, label: 'input layer', labelY: 39 },
    { x: 230.5, top: 62, gap: 41.7, count: 9, label: 'hidden layer 1', labelY: 21 },
    { x: 396.5, top: 62, gap: 41.7, count: 9, label: 'hidden layer 2', labelY: 21 },
    { x: 562.5, top: 62, gap: 41.7, count: 9, label: 'hidden layer 3', labelY: 21 },
    { x: 730, top: 166, gap: 41.7, count: 4, label: 'output layer', labelY: 122 },
  ],
  // 신호가 지나가는 원의 번호. 입력이 달라지면 켜지는 길과 답도 달라진다.
  signals: [
    [[0, 2, 5], [1, 4, 6], [2, 3, 7], [1, 5], [1]],
    [[1, 4, 7], [0, 3, 8], [1, 5, 6], [3, 7], [3]],
    [[3, 5, 6], [2, 5, 7], [0, 4, 8], [2, 6], [0]],
  ],
};

function drawNetwork(figure) {
  const { radius, layers, signals } = NETWORK;
  const make = (name, attributes, parent) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    parent?.append(node);
    return node;
  };
  const point = (layer, index) => ({ x: layers[layer].x, y: layers[layer].top + layers[layer].gap * index });

  // 원의 가장자리에서 가장자리까지
  const link = (layer, from, to) => {
    const a = point(layer, from);
    const b = point(layer + 1, to);
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const ux = (b.x - a.x) / length;
    const uy = (b.y - a.y) / length;
    const end = { x: b.x - ux * radius, y: b.y - uy * radius };
    const wing = (side) => `${(end.x - 6 * ux + side * 2.6 * uy).toFixed(1)} ${(end.y - 6 * uy - side * 2.6 * ux).toFixed(1)}`;
    const tip = `${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
    return {
      line: `M${(a.x + ux * radius).toFixed(1)} ${(a.y + uy * radius).toFixed(1)}L${tip}`,
      head: `M${wing(1)}L${tip}L${wing(-1)}`,
    };
  };
  const output = (index) => {
    const { x, y } = point(layers.length - 1, index);
    return { line: `M${x + radius} ${y}H803`, head: `M797 ${y - 4}L803 ${y}L797 ${y + 4}` };
  };

  const image = figure.querySelector('img');
  const svg = make('svg', { class: 'net', viewBox: '19.7 0 803.3 410', preserveAspectRatio: 'xMinYMin meet', role: 'img', 'aria-label': image.alt });
  // viewBox를 19.7부터 잡아 'input layer'의 왼쪽 끝이 본문 글 줄과 맞게 한다.

  layers.forEach((layer, l) => {
    const group = make('g', { style: `--layer: ${l}` }, svg);
    const indexes = [...Array(layer.count).keys()];
    const links = l < layers.length - 1
      ? indexes.flatMap((from) => [...Array(layers[l + 1].count).keys()].map((to) => ({ from, ...link(l, from, to) })))
      : indexes.map((from) => ({ from, ...output(from) }));

    for (const { from, line } of links) {
      make('path', { class: 'net__line', d: line, pathLength: 1, style: `--order: ${from}` }, group);
    }
    make('path', { class: 'net__heads', d: links.map(({ head }) => head).join('') }, group);
    for (const index of indexes) {
      const { x, y } = point(l, index);
      make('circle', { class: 'net__node', cx: x, cy: y, r: radius, style: `--order: ${index}` }, group);
    }
    make('text', { class: 'net__label', x: layer.x, y: layer.labelY }, group).textContent = layer.label;
  });

  // 신호의 색. 흐름은 꼬리가 투명해지는 띠, 원은 가운데가 진한 빛이다.
  const defs = make('defs', {}, svg);
  const gradient = (name, attributes, stops) => {
    const node = make(name, attributes, defs);
    for (const [offset, color, opacity] of stops) {
      make('stop', { offset, style: `stop-color: var(${color}); stop-opacity: ${opacity}` }, node);
    }
  };
  for (const [name, color, back] of [['go', '--color-ink', false], ['back', '--color-key', true]]) {
    gradient('linearGradient', { id: `net-flow-${name}`, ...(back && { x1: 1, x2: 0 }) },
      [[0, color, 0], [0.4, color, 0.35], [0.85, color, 1], [1, color, 0]]);
    gradient('radialGradient', { id: `net-spark-${name}` },
      [[0, color, 1], [0.45, color, 0.85], [1, color, 0.15]]);
  }

  // 켜진 선들을 마스크로 삼고, 그 뒤로 그라디언트 띠를 옆으로 밀어 선을 따라 흐르게 한다.
  signals.forEach((path, turn) => path.forEach((active, l) => {
    const isLast = l === path.length - 1;
    const start = layers[l].x;
    const end = isLast ? 803 : layers[l + 1].x;
    const tail = (end - start) * 0.9;
    const area = { x: start, y: 0, width: end - start, height: 410 };

    const mask = make('mask', { id: `net-path-${turn}-${l}`, maskUnits: 'userSpaceOnUse', ...area }, defs);
    for (const from of active) {
      const lines = isLast ? [output(from).line] : path[l + 1].map((to) => link(l, from, to).line);
      for (const d of lines) make('path', { class: 'net__path', d }, mask);
    }

    const group = make('g', { style: `--turn: ${turn}; --layer: ${l}` }, svg);
    const flows = make('g', { mask: `url(#net-path-${turn}-${l})` }, group);
    const flow = (name, from, to) => make('rect', {
      class: `net__flow net__flow--${name}`, x: 0, y: 0, width: tail, height: 410,
      fill: `url(#net-flow-${name})`, style: `--from: ${from}px; --to: ${to}px`,
    }, flows);
    flow('go', start - tail, end);
    if (!isLast) flow('back', end, start - tail);

    for (const from of active) {
      const { x, y } = point(l, from);
      for (const name of ['go', 'back']) {
        make('circle', { class: `net__spark net__spark--${name}`, cx: x, cy: y, r: radius, fill: `url(#net-spark-${name})` }, group);
      }
    }
  }));

  image.replaceWith(svg);
}

drawNetwork(document.querySelector('.network'));

// ---------- 섹션 등장 ----------
// 어느 방향에서든 섹션에 들어올 때마다 애니메이션이 처음부터 재생된다.
// 화면에서 완전히 벗어나면 조용히 처음 상태로 돌려놓는다.
// '동작 줄이기'를 켰거나 스크립트가 꺼져 있으면 처음부터 모두 보인다.
const scenes = reducedMotion.matches ? [] : [...document.querySelectorAll('main section')].flatMap((section) => {
  const isIntro = section.classList.contains('intro');
  const items = [...section.querySelectorAll('.reveal')];
  for (const item of items) item.classList.add('will-reveal');
  if (section.closest('.story')) {
    return items.map((item) => ({
      section: item,
      flowing: true,
      playing: false,
      toggle(on) {
        // 여러 칸이 한꺼번에 들어오면 위에 있는 칸부터 차례로 나온다.
        if (on) item.style.setProperty('--start', `${entering++ * STAGGER}s`);
        item.classList.toggle('is-visible', on);
      },
    }));
  }
  return {
    section,
    playing: isIntro, // 인트로는 페이지가 열리자마자 CSS만으로 시작한다.
    toggle(on) {
      if (isIntro) section.classList.toggle('is-away', !on);
      for (const item of items) item.classList.toggle('is-visible', on);
    },
  };
});

// 말풍선 속 질문은 타이핑하듯 나오도록 글자마다 나눈다. --i는 그 칸에서 몇 번째로 찍히는지.
// 단어는 통째로 묶어 줄바꿈이 단어 중간에서 일어나지 않게 하고,
// 화면 낭독기에는 나누기 전 문장을 그대로 읽어 준다.

for (const block of document.querySelectorAll('.ask__bubble')) {
  let index = 0;
  for (const paragraph of block.querySelectorAll(':scope > p')) {
    const spoken = document.createElement('span');
    spoken.className = 'ask__spoken';
    spoken.textContent = paragraph.textContent.replace(/\s+/g, ' ').trim();
    const typed = document.createElement('span');
    typed.setAttribute('aria-hidden', 'true');
    for (const node of [...paragraph.childNodes]) {
      if (node.nodeName === 'BR') {
        typed.append(node);
        typed.append(' '); // 모바일에서 <br>을 감춰도 단어가 붙지 않게
        continue;
      }
      for (const part of node.textContent.split(/(\s+)/)) {
        if (!part) continue;
        if (!part.trim()) {
          typed.append(' ');
          continue;
        }
        const word = document.createElement('span');
        word.className = 'ask__word';
        for (const letter of part) {
          const span = document.createElement('span');
          span.className = 'ask__letter';
          span.style.setProperty('--i', index++);
          span.textContent = letter;
          word.append(span);
        }
        typed.append(word);
      }
    }
    paragraph.replaceChildren(spoken, typed);
  }
  [...block.querySelectorAll('.ask__letter')].at(-1)?.classList.add('is-last');
}

const asks = document.querySelector('.asks');
const STAGGER = 0.3; // 이어 읽는 구간에서 칸과 칸 사이의 간격(초)
let entering = 0;    // 이번 장면에 새로 들어온 칸의 수

function updateScene(scene, width, height) {
  // 푸른 점은 화면에 고정돼 있어 감싼 .finale의 자리로 잰다. 그 검은 화면에 다 덮인
  // '디자이너의 태도'는 화면을 벗어난 것으로 쳐서, 돌아오면 다시 재생한다.
  const pinned = scene.section.classList.contains('pale');
  const box = (pinned ? scene.section.parentElement : scene.section).getBoundingClientRect();
  const covered = scene.section.classList.contains('attitude') && document.querySelector('.finale').getBoundingClientRect().top <= 1;
  const outside = covered || box.bottom <= 1 || box.top >= height - 1 || box.right <= 1 || box.left >= width - 1;
  // 섹션이 제자리에서 떨어진 거리. 0이면 화면에 딱 맞고 1이면 화면 밖이다.
  const distance = Math.max(Math.abs(box.top) / height, Math.abs(box.left) / width);

  // 푸른 점은 코드 화면까지 곧바로 건너뛰어 와도 뒤에서 재생돼야 한다.
  const entered = pinned ? box.top < height * 0.6 && box.bottom > 1 : !covered && (scene.flowing ? box.top < height * 0.85 && box.bottom > 0 && story.getBoundingClientRect().left < width * 0.4 : distance < 0.6);
  if (scene.playing ? outside : entered) {
    scene.playing = !scene.playing;
    scene.toggle(scene.playing);
  }
}

// ---------- 가로 넘기기 ----------
// 인트로 다음 섹션까지는 위아래로, 그 뒤로는 아래로 스크롤해도 옆으로 넘어간다.
// 모바일이거나, 화면이 너무 낮아 내용이 한 장에 안 들어가거나, '동작 줄이기'를 켰으면 평범한 세로 스크롤이 된다.
// 터치 스크롤에 맞춰 옆으로 옮기면 한 박자 늦어 끊겨 보이고, 스냅은 손가락의 흐름을 장마다 멈추게 한다.
const pages = document.querySelector('.pages');
const track = pages.querySelector('.pages__track');
const pageCount = track.querySelectorAll('section').length;
const tallEnough = window.matchMedia('(min-height: 540px)');
const narrow = window.matchMedia('(max-width: 960px)'); // style.css의 모바일 기준과 같다.

track.style.setProperty('--pages', pageCount);
// 마지막 한 칸은 .story가 오른쪽에서 밀려 들어오는 자리다.
for (let i = 0; i <= pageCount; i++) {
  const stop = document.createElement('div');
  stop.className = 'pages__stop';
  pages.append(stop);
}

// ---------- 배경 패럴랙스 ----------
// 배경 요소에 data-parallax="0.5"처럼 붙이면 내용보다 그만큼 느리게 움직인다.
// 0이면 내용과 함께 움직이고 1이면 화면에 고정된다. 세로와 가로 이동에 똑같이 적용된다.
// 섹션이 화면에 딱 맞을 때 이동량이 0이라, 그 순간의 배치는 피그마와 같다.
//
// data-fade="in"은 섹션이 들어오는 동안 서서히 나타나고, "out"은 섹션이 지나가는 동안
// 서서히 사라진다. 둘 다 쓰려면 "in out". 이웃한 두 그림이 경계에서 잘리거나 겹치지 않고 바뀌게 한다.
//
// data-span="2"는 이어지는 섹션 두 장이 그림 하나를 함께 쓴다는 뜻이다. 두 장 사이를 넘기는
// 동안 그림은 화면에 멈춰 있고 글만 넘어간다.
//
// data-rise="0.2"는 data-span으로 함께 쓰는 동안 그림이 위로 올라간다는 뜻이다.
// 값은 처음부터 끝까지 올라가는 거리를 그림 너비에 대한 비율로 적는다.
// data-rise-from="0.5"를 더하면 그 구간의 절반까지는 멈춰 있다가 나머지 절반에서 올라간다.
const layers = [...document.querySelectorAll('[data-parallax]')].map((element) => ({
  element,
  section: element.closest('section'),
  speed: Number(element.dataset.parallax),
  fade: element.dataset.fade?.split(' ') ?? [],
  span: Number(element.dataset.span ?? 1),
  rise: Number(element.dataset.rise ?? 0),
  riseFrom: Number(element.dataset.riseFrom ?? 0),
}));

// 세로 스크롤에서 함께 쓰는 그림을 멈춰 두는 일은 CSS의 sticky에 맡긴다. 스크립트로 붙잡으면
// 터치 스크롤보다 한 박자 늦어 그림이 떨린다.
const holds = []; // 장마다 높이가 조금씩 달라도 맞게, 붙어 있을 길이를 실제 섹션 위치로 잰다.
for (const layer of layers) {
  const { element, section, span } = layer;
  if (span < 2) continue;
  const hold = document.createElement('div');
  hold.className = 'hold';
  layer.hold = hold;
  holds.push({ hold, section, count: span });
  const pin = document.createElement('div');
  pin.className = 'hold__pin';
  element.replaceWith(hold);
  hold.append(pin);
  pin.append(element);
}

// ---------- 타이틀 고정 ----------
// <header data-pin="2">는 같은 타이틀을 쓰는 섹션 두 장을 넘기는 동안 화면에 멈춰 있다.
// 뒤 섹션의 똑같은 타이틀은 가로 넘기기일 때 숨긴다. 마지막 장이 지나가면 함께 넘어간다.
const allSheets = [...track.querySelectorAll('section')];
const pinnedHeaders = [...document.querySelectorAll('header[data-pin]')].map((header) => {
  const section = header.closest('section');
  const count = Number(header.dataset.pin);
  const first = allSheets.indexOf(section);
  for (const next of allSheets.slice(first + 1, first + count)) {
    next.querySelector('header').classList.add('is-covered');
  }

  // 모바일에서는 사본을 화면 위에 붙여 두고 내용만 그 밑으로 지나가게 한다. 원래 타이틀은 자리만 지킨다.
  header.classList.add('is-held');
  for (const next of allSheets.slice(first + 1, first + count)) next.querySelector('header').classList.add('is-held');
  const hold = document.createElement('div');
  hold.className = 'hold hold--title';
  hold.setAttribute('aria-hidden', 'true'); // 화면 낭독기는 원래 타이틀을 읽는다.
  const copy = document.createElement('div');
  copy.className = 'hold__title';
  copy.append(...[...header.children].map((child) => child.cloneNode(true)));
  for (const child of copy.children) child.removeAttribute('id');
  const pin = document.createElement('div');
  pin.className = 'hold__pin';
  pin.append(copy);
  hold.append(pin);
  section.append(hold);
  holds.push({ hold, section, count });
  const passing = allSheets.slice(first, first + count)
    .flatMap((sheet) => [...sheet.children].filter((child) => !child.matches('header, .hold')));
  return { header, section, count, copy, passing };
});

function measureHolds() {
  for (const { hold, section, count } of holds) {
    const last = allSheets[allSheets.indexOf(section) + count - 1];
    hold.style.setProperty('--length', `${last.offsetTop - section.offsetTop}px`);
  }
}
const holdSizes = new ResizeObserver(measureHolds);
for (const sheet of allSheets) holdSizes.observe(sheet);
measureHolds();

let updateQueued = false;

// ---------- 세로로 이어 읽는 구간 ----------
// 가로 넘기기가 끝나면 .story가 오른쪽에서 들어온 뒤 아래로 이어진다. 여기서는 장 단위로
// 끊지 않고 평범하게 스크롤한다. 뒤의 그림(.backdrop)은 아랫부분에서 시작해 윗부분을 드러낸다.
const slot = document.querySelector('.story-slot'); // 원래 자리. 스크롤 위치는 여기서 잰다.
const story = document.querySelector('.story');
const backdropArt = story.querySelector('.backdrop__art');

// 들어오는 동안에는 세로로 흔들리지 않게 화면에 고정해 두고 옆으로만 민다.
function updateStory(paged, width, height, snapToPixel) {
  slot.style.height = paged ? `${story.offsetHeight}px` : '';
  // 끝(마지막 한 화면)에 닿으면 그대로 붙어 있고, 다음 섹션(.tools)이 그 위를 덮으며 올라온다.
  slot.style.top = `${Math.min(0, height - slot.offsetHeight)}px`;
  const top = slot.getBoundingClientRect().top;
  const entering = paged && top > 0.5;
  story.classList.toggle('is-entering', entering);
  const stop = pages.offsetHeight / (pageCount + 1);
  story.style.transform = entering ? `translate3d(${snapToPixel(clamp(top / stop, 0, 1) * width)}px, 0, 0)` : '';
}

function updateBackdrop(height, snapToPixel) {
  if (reducedMotion.matches) {
    backdropArt.style.translate = '';
    return;
  }
  const length = Math.max(1, slot.offsetHeight - height);
  const passed = clamp(-slot.getBoundingClientRect().top / length, 0, 1);
  const spare = Math.max(0, backdropArt.offsetHeight - height);
  backdropArt.style.translate = `0 ${snapToPixel(-spare * (1 - passed))}px`;
}

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

// 마지막 두 장: 검은 화면과 흐린 막은 움직이지 않고 스크롤한 만큼 제자리에서 진해진다.
const finale = document.querySelector('.finale');
document.documentElement.classList.add('has-finale');
function updateFinale() {
  const height = window.innerHeight;
  const top = finale.getBoundingClientRect().top;
  for (const [element, amount] of [
    [finale.querySelector('.pale'), clamp(1 - top / height, 0, 1)],
    [finale.querySelector('.prompt'), clamp(-top / height, 0, 1)],
  ]) {
    element.style.opacity = amount.toFixed(3);
    element.style.visibility = amount > 0.001 ? '' : 'hidden';
  }
  // 흐린 막이 덮이면 뒤의 인용문은 거둬서 코드와 겹쳐 보이지 않게 한다.
  finale.querySelector('.pale__words').style.opacity = (1 - clamp(-top / height, 0, 1)).toFixed(3);
}

// 화면 맨 위의 진행 바. 스크롤한 만큼 왼쪽부터 채워진다.
// 바 뒤의 바탕이 어두운 곳은 흰색, 밝은 곳은 네이비. 옆에서 밀려 들어오는 어두운 바탕은 그 경계에서 색이 갈린다.
const barSections = [...document.querySelectorAll('main section, main .story')];
const bar = document.createElement('div');
bar.className = 'progress';
bar.setAttribute('aria-hidden', 'true');
document.body.append(bar);

function barColor(section) {
  const asks = section.closest('.asks');
  const inked = asks && Number(asks.style.getPropertyValue('--ink')) > 0.5;
  return inked || section.matches('.intro, .story, .sheet--dark, .pale, .prompt') ? '#fff' : 'var(--color-ink)';
}

// 오른쪽 아래의 맨 위로 버튼. 첫 화면에서는 숨기고, 색은 뒤의 바탕을 따른다.
const toTop = document.querySelector('.to-top');
toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

function updateToTop() {
  toTop.classList.toggle('is-shown', window.scrollY > window.innerHeight / 2);
  const box = toTop.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const behind = barSections.findLast((section) => {
    if (Number(section.style.opacity || 1) < 0.5) return false;
    const area = section.getBoundingClientRect();
    return area.left <= x && area.right > x && area.top <= y && area.bottom > y;
  });
  if (behind) toTop.style.color = barColor(behind);
}

function updateBar() {
  updateToTop();
  const width = document.documentElement.clientWidth;
  const end = document.documentElement.scrollHeight - window.innerHeight;
  const done = end > 0 ? Math.min(1, Math.max(0, window.scrollY / end)) : 0;
  bar.style.clipPath = `inset(0 ${(1 - done) * width}px 0 0)`;

  // 바 높이에 걸친 섹션들. 뒤의 것일수록 위에 그려진다.
  const layers = barSections
    .filter((section) => Number(section.style.opacity || 1) >= 0.5) // 아직 덜 채워진 마지막 두 장은 뺀다.
    .map((section) => ({ section, box: section.getBoundingClientRect() }))
    .filter(({ box }) => box.top <= 1 && box.bottom > 1 && box.right > 0 && box.left < width);
  if (!layers.length) return;
  const clamp = (x) => Math.min(width, Math.max(0, x));
  const edges = [...new Set([0, width, ...layers.flatMap(({ box }) => [clamp(box.left), clamp(box.right)])])].sort((a, b) => a - b);
  const stops = edges.slice(1).map((right, i) => {
    const left = edges[i];
    const x = (left + right) / 2;
    const top = layers.findLast(({ box }) => box.left <= x && box.right > x);
    return `${top ? barColor(top.section) : 'var(--color-ink)'} ${left}px ${right}px`;
  });
  bar.style.background = `linear-gradient(90deg, ${stops.join(', ')})`;
}

function updateScroll() {
  updateQueued = false;
  const paged = tallEnough.matches && !reducedMotion.matches && !narrow.matches;
  document.documentElement.classList.toggle('is-paged', paged);

  const ratio = window.devicePixelRatio || 1;
  const snapToPixel = (value) => Math.round(value * ratio) / ratio; // 작은 점 패턴이 번지지 않게
  const width = document.documentElement.clientWidth;
  const height = window.innerHeight;

  if (paged) {
    const { top, height: length } = pages.getBoundingClientRect();
    const page = clamp(-top / (length / (pageCount + 1)), 0, pageCount);
    track.style.transform = `translate3d(${snapToPixel(-page * width)}px, 0, 0)`;
  } else {
    track.style.transform = '';
  }

  updateStory(paged, width, height, snapToPixel);
  updateBackdrop(height, snapToPixel);
  // 이어 읽는 구간에 닿으면 스냅을 끈다. 맨 위에서도 꺼야 첫 스크롤이 되돌아가지 않는다.
  document.documentElement.classList.toggle('is-flowing', slot.getBoundingClientRect().top <= 1);
  // 질문 화면에 들어서면 다시 장 단위로 맞춘다.
  document.documentElement.classList.toggle('is-asking', asks.getBoundingClientRect().top < -1); // 첫 장에서는 꺼야 위로 빠져나간다.
  // 나의 답(흑백) 화면이 고정 제목 자리를 지나는 동안에는 제목도 검게 한다.
  const ink = asks.querySelector('.ask--ink').getBoundingClientRect();
  const title = asks.querySelector('.asks__title').getBoundingClientRect();
  const middle = title.top + title.height / 2;
  // 나의 답 화면이 올라온 만큼 바탕이 흰색으로 섞인다.
  asks.style.setProperty('--ink', Math.min(1, Math.max(0, (height - ink.top) / height)).toFixed(3));
  asks.querySelector('.asks__pin').classList.toggle('is-ink', ink.top < middle && ink.bottom > middle);
  const claude = asks.querySelector('.ask--claude').getBoundingClientRect();
  asks.querySelector('.asks__pin').classList.toggle('is-claude', claude.top < middle && claude.bottom > middle);
  // 모바일은 장 사이에서도 멈출 수 있어, 지나가는 글과 겹치지 않게 그동안 제목을 흐려 둔다.
  const offset = Math.min(...[...asks.querySelectorAll(':scope > .ask')].map((ask) => Math.abs(ask.getBoundingClientRect().top)));
  asks.querySelector('.asks__title').style.opacity = narrow.matches && !reducedMotion.matches && asks.getBoundingClientRect().top < 0
    ? clamp(1.5 - offset / (height * 0.06), 0, 1).toFixed(3) : '';
  // 이름은 스크롤이 움직이기 시작하자마자 가는 방향의 것으로 바꾼다.
  const answerTop = claude.top; // Claude 화면의 위치. GPT 화면은 그 바로 아래에 있다.
  const down = answerTop < lastAnswerTop;
  const moved = answerTop !== lastAnswerTop;
  const between = (top) => top > 8 && top < height - 8;
  if (ink.top <= 8) {
    setSpeaker(ink.bottom > height * 0.4 ? 'GPT' : '');
  } else if (between(ink.top)) {
    if (moved) setSpeaker(down ? 'GPT' : 'Claude');
  } else if (claude.top <= 8) {
    setSpeaker('Claude');
  } else if (between(claude.top)) {
    if (moved) setSpeaker(down ? 'Claude' : '');
  } else {
    setSpeaker('');
  }
  lastAnswerTop = answerTop;
  entering = 0;
  for (const scene of scenes) updateScene(scene, width, height); // 문서 순서, 곧 위에서 아래 순서

  for (const { header, section, count, copy, passing } of pinnedHeaders) {
    const held = clamp(-section.getBoundingClientRect().left, 0, (count - 1) * width);
    header.style.translate = paged ? `${held}px 0` : '';
    // 모바일: 타이틀 밑으로 지나가는 글만 그 자리에서 흐려진다. 배경 그림은 그대로 보인다.
    const line = copy.getBoundingClientRect().bottom;
    const soft = 24 * clamp(-section.getBoundingClientRect().top / 32, 0, 1);
    for (const item of passing) {
      const box = item.getBoundingClientRect();
      const cut = line - box.top;
      const hidden = !paged && narrow.matches && soft > 0 && cut + soft > 0 && box.bottom > 0;
      item.classList.toggle('is-passing', hidden);
      if (!hidden) continue;
      item.style.setProperty('--cut', `${cut.toFixed(1)}px`);
      item.style.setProperty('--cut-end', `${(cut + soft).toFixed(1)}px`);
    }
  }

  for (const { element, section, speed, fade, span, rise, riseFrom, hold } of layers) {
    const box = section.getBoundingClientRect();

    if (reducedMotion.matches) {
      element.style.translate = '';
    } else {
      const sticky = !paged && hold;
      const shift = (start, size, screen, length = (span - 1) * size) => {
        const held = clamp(-start, 0, length);
        const rest = clamp(-start, -screen, length + size) - held;
        return snapToPixel((sticky ? 0 : held) + rest * speed);
      };
      const x = shift(box.left, width, width);
      let y = shift(box.top, box.height, height, sticky ? hold.offsetHeight : undefined);
      if (rise && span > 1) {
        const passed = paged ? -box.left / ((span - 1) * width) : -box.top / ((span - 1) * box.height);
        y -= snapToPixel(clamp((passed - riseFrom) / (1 - riseFrom), 0, 1) * rise * element.offsetWidth);
      }
      // transform 대신 translate를 써야 좌우로 뒤집은(scale) 그림도 같은 방향으로 움직인다.
      element.style.translate = `${x}px ${y}px`;
    }

    // 다음 섹션이 화면의 15%쯤 들어왔을 때부터 70% 들어올 때까지 앞 그림과 뒤 그림이 바뀐다.
    if (fade.length) {
      const ahead = Math.max(box.top / height, box.left / width);
      const left = paged
        ? Math.min(box.bottom / height, box.right / width + span - 1)
        : box.bottom / height + ((span - 1) * box.height) / height;
      const fadeIn = fade.includes('in') ? clamp((0.7 - ahead) / 0.4, 0, 1) : 1;
      const fadeOut = fade.includes('out') ? clamp((left - 0.45) / 0.4, 0, 1) : 1;
      element.style.setProperty('--fade', Math.min(fadeIn, fadeOut).toFixed(3));
    }
  }
  updateFinale();
  updateBar();
}

function queueUpdate() {
  if (updateQueued) return;
  updateQueued = true;
  requestAnimationFrame(updateScroll);
}

window.addEventListener('scroll', queueUpdate, { passive: true });
// 모바일에서는 같은 계산을 두 번 하지 않는다.
window.addEventListener('scroll', () => { if (!narrow.matches) { updateFinale(); updateBar(); } }, { passive: true });
window.addEventListener('resize', queueUpdate);
reducedMotion.addEventListener('change', queueUpdate);
updateScroll();

// ---------- 휠로 한 장씩 넘기기 ----------
// CSS 스냅만으로는 휠을 한 칸 굴렸을 때 제자리로 되돌아온다. 휠과 트랙패드는 조금만 굴려도
// 한 장이 넘어가게 하고, 터치와 키보드는 CSS 스냅에 맡긴다.
const TURN_MS = 1000;
let turning = false;
let lastWheel = { time: 0, size: 0 };

function turnPage(direction) {
  const length = pages.offsetHeight / (pageCount + 1);
  const from = window.scrollY;
  const to = clamp(Math.round(from / length) + direction, 0, pageCount + 1) * length; // 마지막 칸은 .story의 시작
  scrollPage(to);
}

function scrollPage(to) {
  const root = document.documentElement;
  const from = window.scrollY;
  if (Math.abs(to - from) < 1) return;

  turning = true;
  root.style.scrollSnapType = 'none'; // 움직이는 동안 스냅이 끼어들지 않게 잠시 끈다.
  const start = performance.now();
  const step = (now) => {
    const t = clamp((now - start) / TURN_MS, 0, 1);
    const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
    window.scrollTo(0, from + (to - from) * eased);
    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      root.style.scrollSnapType = '';
      turning = false;
    }
  };
  requestAnimationFrame(step);
}

// 이어 읽는 구간의 휠은 목표 위치를 향해 매 프레임 조금씩 따라간다. 휠이 칸 단위로 튀지 않고,
// 글과 배경이 같은 프레임에 움직여 서로 어긋나지 않는다.
const GLIDE_MS = 90; // 클수록 더 미끄러지듯 따라간다
let glideTo = 0;
let gliding = false;

function glide(delta, floor) {
  let bottom = document.documentElement.scrollHeight - window.innerHeight;
  // 위에서 흘러 내려올 때는 첫 질문 화면이 보이기 직전에 멈춘다. 그 아래는 한 장씩 넘긴다.
  const before = asks.getBoundingClientRect().top + window.scrollY - window.innerHeight;
  if (window.scrollY < before - 1) bottom = Math.min(bottom, before);
  glideTo = clamp((gliding ? glideTo : window.scrollY) + delta, floor, bottom);
  if (gliding) return;

  gliding = true;
  let y = window.scrollY;
  let expected = window.scrollY;
  let last = performance.now();
  const step = (now) => {
    // 스크롤바나 키보드로 옮겼으면 따라가던 것을 그만둔다.
    if (Math.abs(window.scrollY - expected) > 2) {
      gliding = false;
      return;
    }
    y += (glideTo - y) * (1 - Math.exp(-Math.max(0, now - last) / GLIDE_MS));
    last = now;
    if (Math.abs(glideTo - y) < 0.5) {
      y = glideTo;
      gliding = false;
    }
    window.scrollTo(0, y);
    expected = window.scrollY;
    updateScroll();
    if (gliding) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ---------- 무거운 준비는 멈춰 있을 때 ----------
// 큰 그림을 기호나 열화상으로 바꾸는 일은 한 번에 0.1초쯤 화면을 멈춘다. 그림이 도착하는 대로
// 하지 않고, 인트로가 다 그려진 뒤 스크롤이 쉬는 틈에 하나씩 한다. 그전에는 원래 그림이 보인다.
// 쓰는 법: await calm(); 다음 줄부터 바로 일한다. (glyphs.js, heat.js)
const INTRO_MS = 4600; // 로고와 문구가 다 나타나는 때
const CALM_MS = 200;   // 이만큼 스크롤이 없으면 멈춘 것으로 본다
let lastScroll = -Infinity;
let calmTurn = Promise.resolve();
window.addEventListener('scroll', () => { lastScroll = performance.now(); }, { passive: true });

function calm() {
  calmTurn = calmTurn.then(() => new Promise((done) => {
    const check = () => {
      const now = performance.now();
      const drawing = now < INTRO_MS && window.scrollY < 1;
      if (drawing || turning || gliding || now - lastScroll < CALM_MS) setTimeout(check, 60);
      else if (window.requestIdleCallback) requestIdleCallback(() => done(), { timeout: 300 });
      else setTimeout(done, 30);
    };
    check();
  }));
  return calmTurn;
}

window.addEventListener('wheel', (event) => {
  // ctrl+휠은 화면 확대라서 건드리지 않는다.
  if (event.ctrlKey || !document.documentElement.classList.contains('is-paged')) return;
  // 암호 코드 상자 위에서는 상자만 스크롤한다. 끝에 닿아도 장은 넘기지 않는다.
  // 장을 넘기려면 상자 바깥에서 굴린다.
  const code = event.target.closest?.('.prompt__code');
  if (code && !turning && code.scrollHeight > code.clientHeight) {
    lastWheel = { time: event.timeStamp, size: Math.abs(event.deltaY) };
    const more = event.deltaY > 0 ? code.scrollTop + code.clientHeight < code.scrollHeight - 1 : code.scrollTop > 0;
    if (!more) event.preventDefault();
    return;
  }
  // 이어 읽는 구간에서는 끊지 않고 흐른다. 맨 위에서 위로 굴릴 때만 다시 장을 넘긴다.
  const storyTop = slot.getBoundingClientRect().top;
  // 질문 화면: 한 번 굴리면 한 장. 첫 장에서 위로 굴리면 아래의 흐름 스크롤로 돌아간다.
  // 마지막의 '디자이너의 태도'도 같은 방식으로 한 장씩 넘긴다.
  const stops = [...asks.querySelectorAll(':scope > .ask'), ...document.querySelectorAll('.attitude-stop, .finale')].map((s) => Math.round(s.getBoundingClientRect().top + window.scrollY));
  stops.push(stops.at(-1) + window.innerHeight); // 암호 프롬프트 장
  // 첫 질문 화면 바로 앞 화면도 한 칸으로 쳐서, 첫 장에도 딱 맞춰 선다.
  stops.unshift(stops[0] - window.innerHeight);
  const down = event.deltaY > 0;
  const inAsks = down ? window.scrollY >= stops[0] - 2 : window.scrollY > stops[0] + 2;
  if (inAsks) {
    event.preventDefault();
    gliding = false;
    const size = Math.abs(event.deltaY) * (event.deltaMode === 1 ? 33 : 1);
    if (newGesture(event.timeStamp, size)) {
      const next = down
        ? stops.find((y) => y > window.scrollY + 2)
        : stops.findLast((y) => y < window.scrollY - 2);
      if (next !== undefined) scrollPage(Math.min(next, document.documentElement.scrollHeight - window.innerHeight));
    }
    return;
  }
  if (!turning && (storyTop < -1 || (storyTop <= 1 && event.deltaY > 0))) {
    lastWheel = { time: event.timeStamp, size: Math.abs(event.deltaY) };
    event.preventDefault();
    // 구간의 시작은 마지막 스냅 칸의 자리다. .story-slot은 앞 섹션에 한 화면 겹쳐 있고, 붙어 있는
    // 동안의 위치는 시작점이 아니라서 앞 섹션에서 잰다.
    const box = pages.getBoundingClientRect();
    const start = box.top + window.scrollY + (box.height / (pageCount + 1)) * pageCount;
    glide(event.deltaY * (event.deltaMode === 1 ? 33 : 1), start);
    return;
  }
  event.preventDefault();

  // 트랙패드에서 옆으로 밀어도 같은 방향으로 넘어간다.
  const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
  const size = Math.abs(delta) * (event.deltaMode === 1 ? 33 : 1);
  if (newGesture(event.timeStamp, size)) turnPage(Math.sign(delta));
}, { passive: false });

// 손을 뗀 뒤 관성으로 점점 약해지는 신호는 새 동작으로 치지 않는다.
function newGesture(time, size) {
  const previous = lastWheel;
  lastWheel = { time, size };
  if (turning || size < 2) return false;

  const paused = time - previous.time > 150;
  const stronger = size > previous.size * 1.3 + 4;
  const steadyWheel = size >= 100 && size >= previous.size;
  return paused || stronger || steadyWheel;
}

// 말풍선 테두리: 넓은 화면의 긴 모양을 좁은 화면에 그대로 넣으면 눌리므로 짧은 모양으로 바꾼다.
{
  const svg = document.querySelector('.ask__bubble > svg');
  const body = svg.querySelector('g > rect');
  const tail = svg.querySelector('g > path');
  const wide = { box: svg.getAttribute('viewBox'), width: body.getAttribute('width'), height: body.getAttribute('height'), rx: body.getAttribute('rx'), d: tail.getAttribute('d') };
  const short = { box: '0 0 654 256', width: '654', height: '168', rx: '84', d: 'M525 160 L590 162 C582 186 557 211 524 217 C515 218 512 213 517 207 C529 193 532 179 525 160 Z' };
  const narrow = matchMedia('(max-width: 960px)');
  const shape = () => {
    const next = narrow.matches ? short : wide;
    svg.setAttribute('viewBox', next.box);
    for (const name of ['width', 'height', 'rx']) body.setAttribute(name, next[name]);
    tail.setAttribute('d', next.d);
  };
  narrow.addEventListener('change', shape);
  shape();
}

// 암호 프롬프트 복사. 클립보드 API를 못 쓰는 주소(http)에서는 선택해서 복사한다.
{
  const button = document.querySelector('.prompt__copy');
  const result = button?.querySelector('.prompt__label span:last-child'); // 굴러 올라오는 두 번째 글자
  const code = document.querySelector('.prompt__code code');
  let timer = 0;
  button.addEventListener('click', async () => {
    let done = true;
    try {
      await navigator.clipboard.writeText(code.textContent);
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      done = document.execCommand('copy');
    }
    result.textContent = done ? '복사완료' : '직접 선택해 복사해 주세요';
    button.classList.add('is-done');
    button.classList.toggle('is-copied', done);
    clearTimeout(timer);
    timer = setTimeout(() => { button.classList.remove('is-done', 'is-copied'); }, 2000);
  });
}

// 새로고침해도 보던 화면에 그대로 남는다. 페이지 높이는 스크립트가 정하므로 브라우저에 맡기지 않고,
// 같은 탭에서 떠날 때 위치를 적어 두었다가 화면이 다 갖춰진 뒤 되돌린다.
{
  const KEY = 'ai-study:scroll';
  history.scrollRestoration = 'manual';
  window.addEventListener('pagehide', () => sessionStorage.setItem(KEY, String(Math.round(window.scrollY))));
  const saved = Number(sessionStorage.getItem(KEY));
  if (saved > 0) {
    const restore = () => {
      window.scrollTo({ top: saved, behavior: 'instant' });
      updateScroll();
    };
    restore();
    window.addEventListener('load', () => requestAnimationFrame(restore), { once: true });
  }
}
