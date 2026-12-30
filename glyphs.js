// ---------- 숫자·점·기호로 그린 그림 ----------
// <div data-glyphs><img ...></div>처럼 감싸면 그림을 읽어 기호로 다시 그린다.
// 밝은 곳은 획이 많은 글자, 어두운 곳은 점과 물결이 되고, 기호가 계속 바뀌며 흔들린다.
// 마우스나 손가락이 지나가면 근처 기호가 밀려나며 빠르게 바뀐다.
// 그림을 읽지 못하면(예: 파일을 더블클릭해 연 경우) 원래 그림이 그대로 보인다.
// 모든 그림의 기본값. 그림마다 다르게 할 값은 아래 ARTWORKS에 적는다.
const GLYPHS = {
  ramp: '.·:~^!|7?J5YPG#&B@', // 명암의 기준. 옅은 곳 → 진한 곳
  // 실제로 섞어 쓰는 글자들. 순서는 상관없다. 획의 양을 재서 ramp의 각 단계와 비슷한 것끼리 섞는다.
  letters: `0123456789ABCDEFGHJKLMNPQRSTUVXYZabcdefghijkmnopqrstuvxyz
    .,:;'"\`·•°˙~^-_=+*!?|/\\()[]{}<>#$%&@§¶†‡
    αβγδεζηθλμξπρσςτφχψωΓΔΘΛΞΠΣΦΨΩ
    ±×÷≈≠≤≥∞∑∏∫∂∇√∈∩∪∧∨¬∴→←↑↓↔○◇□△▽☆`,
  variety: 28,      // 한 단계에서 번갈아 쓰는 글자 수. 높일수록 다양하고, 명암은 조금 거칠어진다
  cell: [6.6, 9],  // 한 칸의 너비와 높이 (1920 화면 기준 px)
  minCell: 4.8,     // 작은 화면에서 칸 너비가 이보다 작아지지 않는다(px)
  density: 0.8,     // 칸을 채우는 비율. 낮을수록 틈이 생겨 선이 잘 보인다
  art: 0,           // 기호 밑에 깔 원래 그림의 진하기. 0이면 기호만 보인다
  floor: 0,         // 이보다 어두운 곳에는 기호를 놓지 않는다
  contrast: null,   // [0.05, 0.97]처럼 적으면 그 구간의 밝기를 끝까지 벌려 명암을 살린다
  detail: 0,        // 주변과의 명암 차이를 키우는 정도. 이목구비처럼 은근한 굴곡을 살린다
  stroke: 0.03,     // 글자 획을 덧그어 굵히는 정도 (칸 높이 대비)
  gain: 1.15,       // 그림의 밝기를 키우는 배율. 높일수록 희고 진하다
  opacity: [0.78, 0.98], // 가장 어두운 곳과 밝은 곳의 진하기
  noise: 1,         // 기호가 물결과 깜빡임에 흔들리는 정도. 낮을수록 형태가 또렷하다
  fps: 30,
  change: 1.6,      // 기호가 1초에 바뀌는 횟수. 칸마다 때가 다르다
  sway: 0.22,       // 흔들리는 폭 (칸 크기 대비)
  signalTime: 5,    // 신호가 한 번 지나가는 시간(초)
  reach: 150,       // 마우스에 반응하는 거리(px)
  push: 26,         // 밀려나는 거리(px)
  nodes: 0.24,      // 선으로 이을 기호의 비율. 전부 이으면 무겁고 뭉개져서 일부만 고른다
  links: 3,         // 고른 기호 하나에서 뻗는 선의 수
  linkReach: 11,    // 선이 닿는 거리 (칸 너비 기준)
  linkWidth: 0.6,   // 선의 굵기(px)
  linkTolerance: 1, // 이보다 밝기가 다른 곳은 선이 건너가지 않는다. 1이면 상관없다
  linkOpacity: 0.55, // 선의 진하기. 신호가 지나는 선은 이보다 조금 진하다
};

// 그림별 설정. 이름은 HTML의 data-glyphs 값과 같다.
// signal은 신호가 지나가는 순서(0 → 1). x, y는 화면에 보이는 그림 안의 위치(0 → 1).
const ARTWORKS = {
  // 가지 끝에서 세포로 모였다가 축삭을 따라 오른쪽 끝으로 나간다.
  neuron: {
    signal(x, y) {
      const onAxon = x > 0.42 && y > 0.53 && !(x < 0.46 && y > 0.63);
      const fromCell = Math.hypot(x - 0.315, (y - 0.48) * 0.75);
      return onAxon ? 0.35 + ((x - 0.42) / 0.54) * 0.65 : Math.max(0, 0.35 - fromCell * 1.17);
    },
  },
  // 다비드 흉상. 빛을 받은 면은 촘촘하게, 그늘은 옅게 채워 이목구비를 살린다. 신호는 머리에서 가슴으로 번진다.
  memory: {
    cell: [5.6, 7.4],
    minCell: 3.4,
    floor: 0.06,
    density: 0.94,
    contrast: null,
    detail: 1,
    opacity: [0.2, 1],
    noise: 0.6,
    nodes: 0.14,
    linkTolerance: 0.12,
    signalTime: 7,
    signal: (x, y) => Math.hypot(x - 0.5, (y - 0.1) * 1.42) / 1.35,
  },
  // 트랜스포머의 물고기. 비늘과 지느러미의 결이 보이게 칸을 작게 한다. 신호는 꼬리에서 머리(화면 왼쪽)로 간다.
  fish: {
    cell: [5.6, 7.4],
    minCell: 3.4,
    floor: 0.06,
    density: 0.94,
    detail: 1.6,
    contrast: [0.03, 0.93], // 선으로만 된 그림이라, 밝기 구간을 벌려야 비늘과 아가미가 드러난다.
    opacity: [0.04, 1],
    noise: 0.45,
    nodes: 0.08,
    linkTolerance: 0.12,
    signalTime: 7,
    signal: (x) => 1 - x,
    // 유영: 몸의 중심선을 따라 머리에서 꼬리로 물결이 지나가고, 몸 전체가 천천히 떠오르내린다.
    swim: {
      spine: [[0.135, 0.22], [0.31, 0.25], [0.59, 0.36], [0.74, 0.52], [0.72, 0.66], [0.59, 0.71], [0.45, 0.72], [0.3, 0.77]], // 머리 → 꼬리
      period: 3.2,            // 물결 한 번(초)
      waves: 5,               // 머리에서 꼬리까지의 물결 위상 차(라디안)
      sway: [0.003, 0.016],   // 머리와 꼬리의 흔들림 폭 (그림 너비 대비)
      bob: 0.014,             // 몸 전체가 오르내리는 폭 (그림 높이 대비)
      drift: 0.008,           // 앞뒤로 밀려가는 폭 (그림 너비 대비)
      tilt: 0.014,            // 몸 전체가 기우는 각도(라디안)
      water: [0.85, 0.95],    // 이 높이부터 아래는 물결이라 점점 고정한다.
    },
    // 꼬리 흔들기. x, y는 화면에 보이는 그림 안의 위치(0 → 1). weight가 0이면 고정, 1이면 끝까지 흔들린다.
    tail: {
      pivot: [0.47, 0.72], // 꼬리가 돌아가는 축
      angle: 0.07,         // 흔드는 각도(라디안)
      period: 3.2,         // 한 번 오가는 시간(초)
      lag: 1.4,            // 끝이 늦게 따라오는 정도. 0이면 뻣뻣하게 흔들린다.
      weight(x, y) {
        const ease = (from, to, value) => {
          const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
          return t * t * (3 - 2 * t);
        };
        // 왼쪽 끝의 물결과 위쪽의 몸통은 움직이지 않는다.
        return ease(0.47, 0.3, x) * ease(0.25, 0.28, x) * ease(0.54, 0.59, y);
      },
    },
  },
  // 엔비디아의 그래픽카드 도면. 가는 선이 보이게 칸을 작게 하고, 정면도의 냉각팬 두 개가 돈다.
  gpu: {
    cell: [3.5, 4.6],
    minCell: 3,
    floor: 0.06,
    density: 0.94,
    detail: 1.2,
    contrast: [0.03, 0.93],
    opacity: [0.1, 1],
    noise: 0.4,
    sway: 0.1,
    nodes: 0.06,
    linkTolerance: 0.12,
    signalTime: 7,
    // centers는 그림 안의 위치(0 → 1), radius는 그림 너비 대비, period는 한 바퀴 도는 시간(초).
    spin: {
      centers: [[0.375, 0.284], [0.625, 0.284]],
      radius: 0.0735,
      period: 4.5,
    },
  },
  // 앤트로피와 오픈에이아이 뒤의 고래와 손. 화면을 크게 덮고 스크롤 중에도 그려지므로,
  // 칸을 조금 크게 하고 장면 수와 잇는 선을 줄여 가볍게 한다.
  whale: {
    cell: [7, 9.2],
    minCell: 3.6,
    floor: 0.06,
    density: 0.94,
    detail: 1.4,
    contrast: [0.03, 0.93],
    opacity: [0.08, 1],
    noise: 0.45,
    sway: 0.12,
    reach: 0, // 글을 읽는 배경이라 마우스에 반응하지 않는다.
    // 그림이 화면보다 훨씬 커서, 캔버스는 보이는 만큼만 두고 그림을 따라 옮기며 그린다(WebGL).
    // 값은 위아래로 더 그려 두는 폭(화면 높이 대비). 다음 장면이 그려지기 전에 드러날 곳이다.
    follow: 0.15,
    bands: 4, // WebGL을 못 쓸 때: 화면을 가로 띠로 나눠 2D 캔버스에 한 장면에 하나씩 돌아가며 그린다.
    nodes: 0, // 이 그림은 연결선 없이 기호만 그린다.
    linkTolerance: 0.12,
    signalTime: 9,
    signal: (x, y) => y,
  },
  // 피었다 지는 꽃. 그림 파일 없이 bloom.js가 매 장면 새로 그린다. 신호는 꽃 가운데에서 퍼진다.
  bloom: {
    live: true,
    cell: [6.6, 8.6],
    minCell: 3.6,
    density: 0.94,
    stroke: 0.1,
    gain: 1.6,
    opacity: [0.16, 1.1],
    noise: 0.6,
    nodes: 0.14,
    linkTolerance: 0.2,
    signalTime: 7,
    signal: (x, y) => Math.hypot(x - 0.53, (y - 0.5) * 0.9) / 0.75,
  },
};

const stillness = window.matchMedia('(prefers-reduced-motion: reduce)');
const compact = window.matchMedia('(max-width: 960px)');
const COMPACT_FPS = 20; // 모바일에서 기호를 다시 그리는 횟수(초당)
const pointer = { x: 0, y: 0, power: 0, target: 0 };

window.addEventListener('pointermove', (event) => {
  // 멀리서 갑자기 나타났을 때 화면을 가로질러 오지 않게 한다.
  if (pointer.power < 0.05) Object.assign(pointer, { x: event.clientX, y: event.clientY });
  pointer.nextX = event.clientX;
  pointer.nextY = event.clientY;
  pointer.target = 1;
}, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { pointer.target = 0; });
window.addEventListener('pointerup', (event) => { if (event.pointerType !== 'mouse') pointer.target = 0; });
window.addEventListener('pointercancel', () => { pointer.target = 0; });

// 칸이 몸의 어디쯤인지(along: 머리 0 → 꼬리 1)와 물결이 밀 방향을 구한다.
// 가까운 마디일수록 크게 섞어, 마디가 바뀌는 곳에서 그림이 끊기지 않게 한다.
function placeOnSpine(spine, x, y, width, height) {
  const points = spine.map(([px, py]) => [px * width, py * height]);
  const lengths = points.slice(1).map((point, i) => Math.hypot(point[0] - points[i][0], point[1] - points[i][1]));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  let weights = 0, along = 0, nx = 0, ny = 0, passed = 0;
  lengths.forEach((length, i) => {
    const [ax, ay] = points[i];
    const dx = (points[i + 1][0] - ax) / length;
    const dy = (points[i + 1][1] - ay) / length;
    const reach = Math.min(length, Math.max(0, (x - ax) * dx + (y - ay) * dy));
    const weight = 1 / (Math.hypot(x - ax - dx * reach, y - ay - dy * reach) + width * 0.02) ** 4;
    weights += weight;
    along += weight * (passed + reach) / total;
    nx += weight * -dy;
    ny += weight * dx;
    passed += length;
  });
  return { along: along / weights, nx: nx / weights, ny: ny / weights };
}

function randomAt(a, b) {
  let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// 고른 기호마다 가장 가까운 이웃 몇 개와 짝을 짓는다. 짝은 한 번만 정하고, 선은 매 장면 기호를 따라 움직인다.
// inside(a, b)가 거짓이면, 곧 선이 그림 밖의 빈 곳을 지나면 잇지 않는다.
function linkNodes(nodes, reach, count, inside) {
  const buckets = new Map();
  const key = (x, y) => `${Math.floor(x / reach)},${Math.floor(y / reach)}`;
  nodes.forEach((node, i) => {
    node.id = i;
    const k = key(node.x, node.y);
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(node);
  });

  const pairs = new Map();
  for (const node of nodes) {
    const near = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        for (const other of buckets.get(key(node.x + dx * reach, node.y + dy * reach)) ?? []) {
          const distance = Math.hypot(other.x - node.x, other.y - node.y);
          if (other !== node && distance < reach) near.push([distance, other]);
        }
      }
    }
    near.sort((a, b) => a[0] - b[0]);
    let made = 0;
    for (const [, other] of near) {
      if (made === count) break;
      if (!inside(node, other)) continue;
      made += 1;
      pairs.set(`${Math.min(node.id, other.id)}-${Math.max(node.id, other.id)}`, [node, other]);
    }
  }
  return [...pairs.values()];
}

// 칸마다 둘레 radius칸 안의 평균. 그림 밖의 빈 칸은 빼서 윤곽이 번지지 않게 한다.
function averageAround(values, cols, rows, radius) {
  const result = new Float32Array(values.length);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      let sum = 0;
      let count = 0;
      for (let y = Math.max(0, row - radius); y <= Math.min(rows - 1, row + radius); y++) {
        for (let x = Math.max(0, col - radius); x <= Math.min(cols - 1, col + radius); x++) {
          const value = values[y * cols + x];
          if (value < 0.02) continue;
          sum += value;
          count += 1;
        }
      }
      result[row * cols + col] = count ? sum / count : 0;
    }
  }
  return result;
}

// 기호가 수만 개인 그림은 WebGL로 한 번에 그린다. 2D 캔버스에 하나씩 찍으면 두 장이 함께
// 보이는 장 넘김에서 끊긴다. WebGL을 못 쓰면 null을 돌려주고 2D 캔버스로 그린다.
function createSprites(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false });
  if (!gl) return null;

  function program(vertex, fragment) {
    const made = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, `#version 300 es\nprecision highp float;\n${source}`);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
    }
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made));
    return made;
  }

  let stamp, stroke, stampData, lineData, texture, count = 1;

  function setup() {
    // 기호 하나: 가운데 좌표, 크기, 글자 번호, 진하기
    stamp = program(`
      layout(location = 0) in vec3 place;
      layout(location = 1) in vec2 look;
      uniform vec2 screen;
      uniform float count;
      out vec2 at;
      out float alpha;
      void main() {
        vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
        vec2 point = place.xy + (corner - 0.5) * place.z;
        gl_Position = vec4(point / screen * vec2(2, -2) + vec2(-1, 1), 0, 1);
        at = vec2((look.x + corner.x) / count, corner.y);
        alpha = look.y;
      }`, `
      uniform sampler2D atlas;
      in vec2 at;
      in float alpha;
      out vec4 color;
      void main() { color = vec4(texture(atlas, at).a * alpha); }`);
    stroke = program(`
      layout(location = 0) in vec2 point;
      uniform vec2 screen;
      void main() { gl_Position = vec4(point / screen * vec2(2, -2) + vec2(-1, 1), 0, 1); }`, `
      uniform float alpha;
      out vec4 color;
      void main() { color = vec4(alpha); }`);
    stampData = gl.createBuffer();
    lineData = gl.createBuffer();
    texture = gl.createTexture();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  setup();
  let source;

  function upload() {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    for (const way of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, way, gl.LINEAR);
  }

  // 그래픽 장치가 잠시 끊겼다 돌아오면 다시 준비한다.
  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { setup(); upload(); });

  return {
    atlas(image, glyphs) {
      source = image;
      count = glyphs;
      upload();
    },
    // stamps: 기호마다 x, y, 크기, 글자 번호, 진하기
    draw(stamps, total, width, height) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(stamp);
      gl.uniform2f(gl.getUniformLocation(stamp, 'screen'), width, height);
      gl.uniform1f(gl.getUniformLocation(stamp, 'count'), count);
      gl.bindBuffer(gl.ARRAY_BUFFER, stampData);
      gl.bufferData(gl.ARRAY_BUFFER, stamps.subarray(0, total * 5), gl.STREAM_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
      gl.vertexAttribDivisor(0, 1);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
      gl.vertexAttribDivisor(1, 1);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, total);
    },
    lines(points, alpha, width, height) {
      gl.useProgram(stroke);
      gl.uniform2f(gl.getUniformLocation(stroke, 'screen'), width, height);
      gl.uniform1f(gl.getUniformLocation(stroke, 'alpha'), alpha);
      gl.bindBuffer(gl.ARRAY_BUFFER, lineData);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STREAM_DRAW);
      gl.disableVertexAttribArray(1);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(0, 0);
      gl.drawArrays(gl.LINES, 0, points.length / 2);
    },
  };
}

async function drawWithGlyphs(host) {
  const image = host.querySelector('img'); // 매 장면 새로 그리는 그림(live)에는 없다.
  if (image) image.loading = 'eager';
  if (image && !image.complete) await new Promise((done) => image.addEventListener('load', done, { once: true }));
  if (image) await image.decode().catch(() => {}); // 압축 풀기는 화면을 멈추지 않고 미리 한다.
  await document.fonts.load('600 20px "Plus Jakarta Sans"').catch(() => {});

  const canvas = document.createElement('canvas');
  const look = { ...GLYPHS, signal: (x) => x, ...ARTWORKS[host.dataset.glyphs] };
  // 모양이 바뀌는 그림은 2D 캔버스 그대로 쓴다.
  const sprites = !look.live ? createSprites(canvas) : null;
  if (sprites) look.bands = 0;
  const frameBox = sprites && look.follow ? host.parentElement : null; // 그림이 비쳐 보이는 틀. 이 크기만큼만 그린다.
  const pane = { x: 0, y: 0, width: 0, height: 0 }; // 지금 캔버스가 덮고 있는 자리(그림 안의 px)
  const context = sprites ? null : canvas.getContext('2d');
  let stamps = new Float32Array(0); // sprites에 넘길 이번 장면의 기호들
  // 좌우로 뒤집은 그림은 읽을 때 뒤집고 캔버스는 바로 세워, 글자가 거꾸로 보이지 않게 한다.
  const flipped = getComputedStyle(host).scale.startsWith('-1');
  if (flipped) canvas.style.scale = '-1 1';
  let cells = [];
  let links = [];
  let shot = 0;
  let choices = [];
  let paint, light;  // live 그림에서만 쓴다: 그리는 함수와 칸마다의 밝기
  let entered = 0;   // 섹션에 들어온 시각(초)
  let atlas, tile, ratio, cellWidth, cellHeight, width, height;

  function build() {
    width = host.clientWidth;
    height = host.clientHeight;
    if (!width || !height) return;

    // 피그마 1px이 화면에서 몇 px인지. live 그림은 섹션 크기로 잰다.
    const unit = image ? width / Number(image.getAttribute('width')) : Math.min(host.closest('section').clientWidth / 1920, height / 1080);
    cellWidth = Math.max(look.minCell, look.cell[0] * unit);
    cellHeight = cellWidth * (look.cell[1] / look.cell[0]);
    // 아주 큰 화면에서도 버거워지지 않게 캔버스 전체 픽셀 수에 한도를 둔다.
    // 모바일에서는 2배까지, 큰 그림은 500만 픽셀까지만 그린다. 3배 화면을 그대로 채우면 스크롤이 끊긴다.
    ratio = Math.min(window.devicePixelRatio || 1, compact.matches ? 2 : Infinity, Math.sqrt((compact.matches ? 5e6 : 12e6) / (width * height)));
    pane.width = frameBox ? Math.min(width, frameBox.clientWidth) : width;
    pane.height = frameBox ? Math.min(height, Math.ceil(frameBox.clientHeight * (1 + look.follow * 2))) : height;
    canvas.width = Math.round(pane.width * ratio);
    canvas.height = Math.round(pane.height * ratio);
    if (frameBox) {
      canvas.style.width = `${pane.width}px`;
      canvas.style.height = `${pane.height}px`;
    }

    const cols = Math.floor(width / cellWidth);
    const rows = Math.floor(height / cellHeight);
    if (look.live) readLive(cols, rows);
    else readImage(cols, rows);
    drawAtlas();
    if (sprites) {
      sprites.atlas(atlas, atlas.width / tile);
      stamps = new Float32Array(cells.length * 5);
    }
  }

  // 모양이 계속 바뀌는 그림: 화면의 모든 칸을 준비해 두고, 밝기는 draw에서 매번 채운다.
  function readLive(cols, rows) {
    paint = createBloom(cols, rows, width, height);
    cells = [];
    for (let row = 1; row < rows - 1; row++) {
      for (let col = 1; col < cols - 1; col++) {
        cells.push({
          x: (col + 0.5) * cellWidth,
          y: (row + 0.5) * cellHeight,
          index: row * cols + col,
          cols,
          level: 0,
          seed: randomAt(col, row),
          full: randomAt(row, col + 5000) <= look.density,
          order: look.signal(col / cols, row / rows),
        });
      }
    }
    const nodes = cells.filter((cell) => cell.full && randomAt(cell.seed * 1e6, 3) < look.nodes);
    links = linkNodes(nodes, cellWidth * look.linkReach, look.links, () => true);
    for (const link of links) {
      const middle = (a, b) => Math.floor((a + b) / 2);
      link.push(middle(link[0].y / cellHeight, link[1].y / cellHeight) * cols + middle(link[0].x / cellWidth, link[1].x / cellWidth));
    }
  }

  // 칸의 밝기를 이번 장면의 것으로 바꾼다. 비어 있으면 거짓을 돌려준다.
  function refresh(cell) {
    const i = cell.index;
    const value = light[i];
    if (value >= 0.07) {
      cell.level = Math.min(1, value * look.gain);
      return cell.full;
    }
    cell.level = 0;
    if (cell.seed > 0.3) return false;
    return Math.max(light[i - 1], light[i + 1], light[i - cell.cols], light[i + cell.cols]) >= 0.15;
  }

  function readImage(cols, rows) {
    // 그림을 칸 수의 3배로 줄여 칸마다 9곳의 밝기를 평균 낸다.
    const sample = document.createElement('canvas');
    sample.width = cols * 3;
    sample.height = rows * 3;
    const reader = sample.getContext('2d', { willReadFrequently: true });
    reader.imageSmoothingQuality = 'high';
    if (flipped) reader.setTransform(-1, 0, 0, 1, sample.width, 0);
    reader.drawImage(image, 0, 0, sample.width, sample.height);
    const { data } = reader.getImageData(0, 0, sample.width, sample.height);

    const light = new Float32Array(cols * rows);
    for (let y = 0; y < sample.height; y++) {
      for (let x = 0; x < sample.width; x++) {
        const i = (y * sample.width + x) * 4;
        light[Math.floor(y / 3) * cols + Math.floor(x / 3)] += (data[i] * data[i + 3]) / 65025 / 9;
      }
    }

    // 가까운 칸끼리의 평균(선 무늬를 뭉갠 밝기)이 넓은 주변의 평균보다 밝은 만큼 더 밝게 한다.
    let shade = light;
    if (look.detail) {
      const near = averageAround(light, cols, rows, 1);
      const wide = averageAround(light, cols, rows, 8);
      shade = near.map((value, i) => value + look.detail * (value - wide[i]));
    }

    let tone = (value) => Math.min(1, value * look.gain);
    if (look.contrast) {
      const sorted = shade.filter((_, i) => light[i] >= 0.07).sort();
      const [low, high] = look.contrast.map((part) => sorted[Math.floor(part * (sorted.length - 1))]);
      tone = (value) => Math.min(1, Math.max(0, (value - low) / (high - low)));
    }

    cells = [];
    for (let row = 1; row < rows - 1; row++) {
      for (let col = 1; col < cols - 1; col++) {
        const i = row * cols + col;
        const seed = randomAt(col, row);
        let level = light[i];
        const halo = level < 0.07;
        if (halo) {
          // 가장자리 밖으로 흩어진 점
          const near = Math.max(light[i - 1], light[i + 1], light[i - cols], light[i + cols]);
          if (near < 0.15 || seed > 0.3) continue;
          level = 0;
        } else if (randomAt(row, col + 5000) > look.density) {
          continue;
        }
        const value = halo ? 0 : tone(shade[i]);
        if (value < look.floor) continue;
        // 도는 팬 안의 칸은 어느 팬의 가운데를 도는지 적어 둔다.
        const hub = look.spin?.centers
          .map(([cx, cy]) => [cx * width, cy * height])
          .find(([cx, cy]) => Math.hypot((col + 0.5) * cellWidth - cx, (row + 0.5) * cellHeight - cy) < look.spin.radius * width);
        cells.push({
          x: (col + 0.5) * cellWidth,
          y: (row + 0.5) * cellHeight,
          hub,
          level: value,
          seed,
          halo,
          bend: look.tail ? look.tail.weight(col / cols, row / rows) : 0,
          order: look.signal(col / cols, row / rows),
        });
      }
    }

    if (look.swim) {
      const [from, to] = look.swim.water;
      for (const cell of cells) {
        const low = Math.min(1, Math.max(0, (cell.y / height - from) / (to - from)));
        cell.swim = { ...placeOnSpine(look.swim.spine, cell.x, cell.y, width, height), free: 1 - low };
      }
    }

    // 두 기호 사이를 반 칸 간격으로 짚어 보며 모두 그림 안인지 확인한다.
    const lightAt = (x, y) => light[Math.floor(y / cellHeight) * cols + Math.floor(x / cellWidth)];
    const inside = (a, b) => {
      if (a.hub?.[0] !== b.hub?.[0]) return false; // 도는 팬과 멈춘 몸체는 잇지 않는다.
      const base = lightAt(a.x, a.y);
      if (Math.abs(lightAt(b.x, b.y) - base) > look.linkTolerance) return false;
      const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (cellWidth / 2));
      for (let step = 1; step < steps; step++) {
        const here = lightAt(a.x + ((b.x - a.x) * step) / steps, a.y + ((b.y - a.y) * step) / steps);
        if (here < 0.05 || Math.abs(here - base) > look.linkTolerance) return false;
      }
      return true;
    };
    const nodes = cells.filter((cell) => !cell.halo && randomAt(cell.seed * 1e6, 3) < look.nodes);
    links = linkNodes(nodes, cellWidth * look.linkReach, look.links, inside);
  }

  function drawAtlas() {
    // 글자를 미리 한 줄로 그려 두고 매 장면마다 찍어 낸다.
    const glyphs = [...new Set((look.ramp + look.letters).replace(/\s/g, ''))];
    tile = Math.ceil(cellHeight * 1.5 * ratio);
    atlas = document.createElement('canvas');
    atlas.width = tile * glyphs.length;
    atlas.height = tile;
    const pen = atlas.getContext('2d');
    pen.font = `600 ${cellHeight * 1.02 * ratio}px "Plus Jakarta Sans", sans-serif`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillStyle = '#fff';
    pen.strokeStyle = '#fff';
    pen.lineJoin = 'round';
    pen.lineWidth = cellHeight * look.stroke * ratio; // 크림색 바탕에서도 보이게 획을 굵힌다.
    glyphs.forEach((glyph, i) => {
      pen.fillText(glyph, (i + 0.5) * tile, tile / 2);
      pen.strokeText(glyph, (i + 0.5) * tile, tile / 2);
    });

    // 글자마다 획의 양을 재서, 명암의 단계마다 양이 비슷한 글자를 모아 둔다.
    const drawn = pen.getImageData(0, 0, atlas.width, tile).data;
    const ink = new Float64Array(glyphs.length);
    for (let i = 3; i < drawn.length; i += 4) ink[Math.floor((((i - 3) / 4) % atlas.width) / tile)] += drawn[i];
    choices = [...look.ramp].map((guide) => {
      const target = ink[glyphs.indexOf(guide)];
      return glyphs.map((_, i) => i)
        .sort((a, b) => Math.abs(ink[a] - target) - Math.abs(ink[b] - target))
        .slice(0, look.variety);
    });
  }

  // 틀에 보이는 곳이 캔버스 가장자리에 다가가면 참. 제때 다시 그려 빈 곳이 드러나지 않게 한다.
  function leaving() {
    const top = frameBox.getBoundingClientRect().top - host.getBoundingClientRect().top;
    const spare = frameBox.clientHeight * look.follow * 0.4;
    return (pane.y > 0 && top < pane.y + spare)
      || (pane.y + pane.height < height && top + frameBox.clientHeight > pane.y + pane.height - spare);
  }

  // whole: 화면 밖까지 전부 그린다. bands 그림은 스크롤할 때 드러날 곳이 미리 그려져 있어야 한다.
  function draw(seconds, whole = false) {
    const box = host.getBoundingClientRect();
    const px = pointer.x - box.left;
    const py = pointer.y - box.top;
    const last = choices.length - 1;
    const signal = ((seconds / look.signalTime) % 1) * 1.3 - 0.15;
    const size = tile / ratio;
    const all = look.bands && whole;
    let top = all ? 0 : -box.top - 20;
    let bottom = all ? height : window.innerHeight - box.top + 20;
    let left = all ? 0 : -box.left - 20;
    let right = all ? width : window.innerWidth - box.left + 20;
    if (frameBox) {
      const view = frameBox.getBoundingClientRect();
      const within = (value, max) => Math.min(Math.max(value, 0), Math.max(0, max));
      pane.x = within(view.left - box.left, width - pane.width);
      pane.y = within(view.top - box.top - (pane.height - view.height) / 2, height - pane.height);
      canvas.style.translate = `${pane.x}px ${pane.y}px`;
      left = pane.x - size;
      right = pane.x + pane.width + size;
      top = pane.y - size;
      bottom = pane.y + pane.height + size;
    }

    let total = 0;
    context?.setTransform(ratio, 0, 0, ratio, 0, 0);
    // bands 그림은 이번 차례의 띠만 지우고 다시 그린다. 나머지는 앞서 그린 것이 남는다.
    const banded = look.bands && !whole;
    if (banded) {
      const tall = Math.ceil((window.innerHeight + 40) / look.bands);
      const first = Math.floor(top / tall);
      const count = Math.floor(bottom / tall) - first + 1;
      const band = first + (shot % count);
      top = band * tall;
      bottom = top + tall;
      context.save();
      context.beginPath();
      context.rect(0, top, width, tall);
      context.clip();
      context.clearRect(0, top, width, tall);
    } else {
      context?.clearRect(0, 0, width, height);
    }
    // 띠의 경계에 걸친 기호가 잘려 보이지 않게, 이웃 띠의 기호도 함께 찍는다.
    const pad = banded ? size : 0;

    if (look.live) {
      const turn = (seconds - entered) / BLOOM.seconds + BLOOM.begin;
      light = paint(stillness.matches ? BLOOM.still : turn % 1, seconds);
    }

    shot += 1;
    for (const cell of cells) {
      // 도는 칸은 화면 밖에 있다가도 돌아서 들어오므로, 팬 지름만큼 넉넉하게 본다.
      const reach = cell.hub ? look.spin.radius * width * 2 : 0;
      if (cell.y < top - reach - pad || cell.y > bottom + reach + pad || cell.x < left - reach || cell.x > right + reach) continue;
      if (look.live && !refresh(cell)) continue;

      // 넓게 번지는 물결이 농도와 위치를 함께 흔든다.
      const wave = Math.sin(cell.x * 0.011 + seconds * 1.1) + Math.sin(cell.y * 0.014 - seconds * 0.9 + cell.x * 0.004);
      let x = cell.x + Math.sin(seconds * 1.3 + cell.y * 0.03) * cellWidth * look.sway;
      let y = cell.y + Math.cos(seconds * 1.1 + cell.x * 0.025) * cellHeight * look.sway;

      // 냉각팬: 팬 안의 칸을 통째로 가운데 둘레로 돌린다.
      if (cell.hub && !stillness.matches) {
        const turn = (seconds / look.spin.period) * Math.PI * 2;
        const dx = cell.x - cell.hub[0];
        const dy = cell.y - cell.hub[1];
        x += dx * (Math.cos(turn) - 1) - dy * Math.sin(turn);
        y += dx * Math.sin(turn) + dy * (Math.cos(turn) - 1);
      }

      // 꼬리: 축을 중심으로 돌린다. 끝으로 갈수록 크게, 조금 늦게 따라온다.
      if (cell.bend && !stillness.matches) {
        const { pivot, angle, period, lag } = look.tail;
        const turn = angle * cell.bend * Math.sin((seconds / period) * Math.PI * 2 - cell.bend * lag);
        const dx = cell.x - pivot[0] * width;
        const dy = cell.y - pivot[1] * height;
        x += dx * (Math.cos(turn) - 1) - dy * Math.sin(turn);
        y += dx * Math.sin(turn) + dy * (Math.cos(turn) - 1);
      }

      if (cell.swim && !stillness.matches) {
        const { period, waves, sway, bob, drift, tilt } = look.swim;
        const { along, nx, ny, free } = cell.swim;
        const beat = (seconds / period) * Math.PI * 2;
        const push = (sway[0] + (sway[1] - sway[0]) * along * along) * width * Math.sin(beat - along * waves);
        const turn = tilt * Math.sin(beat * 0.5);
        x += (nx * push + drift * width * Math.sin(beat * 0.33) - (cell.y - height / 2) * turn) * free;
        y += (ny * push + bob * height * Math.sin(beat * 0.5 + 1.6) + (cell.x - width / 2) * turn) * free;
      }

      const gap = (cell.order - signal) / 0.045;
      const lit = Math.exp(-gap * gap);

      let touch = 0;
      if (pointer.power > 0.01) {
        const dx = cell.x - px;
        const dy = cell.y - py;
        const distance = Math.hypot(dx, dy) || 1;
        if (distance < look.reach) {
          touch = (1 - distance / look.reach) ** 2 * pointer.power;
          const shove = touch * look.push * (0.5 + cell.seed);
          x += (dx / distance) * shove;
          y += (dy / distance) * shove;
        }
      }

      cell.drawnX = x;
      cell.drawnY = y;
      cell.lit = Math.max(lit, touch);
      cell.shot = shot;

      const rate = look.change * (0.5 + cell.seed) + (touch > 0.05 ? 9 : 0);
      const turn = Math.floor(seconds * rate + cell.seed * 100);
      const flicker = randomAt(turn, Math.floor(cell.seed * 1e6)) - 0.5;
      const level = cell.level + wave * 0.07 * look.noise + flicker * (0.28 * look.noise + touch * 2) + lit * 0.25;
      const choice = choices[Math.round(Math.min(1, Math.max(0, level)) * last)];
      const glyph = choice[Math.floor(randomAt(turn + 7919, Math.floor(cell.seed * 1e6)) * choice.length)];

      const alpha = Math.min(1, look.opacity[0] + cell.level * (look.opacity[1] - look.opacity[0]) + wave * 0.08 * look.noise + lit * 0.4 + touch * 0.4);
      const scale = size * (1 + lit * 0.25);
      if (sprites) {
        stamps[total] = x - pane.x;
        stamps[total + 1] = y - pane.y;
        stamps[total + 2] = scale;
        stamps[total + 3] = glyph;
        stamps[total + 4] = Math.max(0, alpha);
        total += 5;
        continue;
      }
      context.globalAlpha = alpha;
      context.drawImage(atlas, glyph * tile, 0, tile, tile, x - scale / 2, y - scale / 2, scale, scale);
    }

    if (sprites) sprites.draw(stamps, total / 5, pane.width, pane.height);

    // 선은 평소의 것과 신호가 지나는 것, 두 묶음으로 한꺼번에 긋는다.
    const calm = sprites ? [] : new Path2D();
    const bright = sprites ? [] : new Path2D();
    for (const [a, b, middle] of links) {
      if (look.bands) {
        if (a.drawnX === undefined || b.drawnX === undefined || Math.max(a.y, b.y) < top - pad || Math.min(a.y, b.y) > bottom + pad) continue;
      } else if (a.shot !== shot || b.shot !== shot) continue;
      // 모양이 바뀌는 그림은 선이 꽃잎 밖이나 다른 꽃잎으로 건너가는지 매번 확인한다.
      if (look.live && (light[middle] < 0.07 || Math.abs(a.level - b.level) > look.linkTolerance)) continue;
      const line = Math.max(a.lit, b.lit) > 0.35 ? bright : calm;
      if (sprites) {
        line.push(a.drawnX - pane.x, a.drawnY - pane.y, b.drawnX - pane.x, b.drawnY - pane.y);
        continue;
      }
      line.moveTo(a.drawnX, a.drawnY);
      line.lineTo(b.drawnX, b.drawnY);
    }
    if (sprites) {
      // WebGL의 선은 1px이라, 그보다 가늘어야 하는 만큼은 옅게 한다.
      const thin = Math.min(1, look.linkWidth * ratio);
      sprites.lines(calm, look.linkOpacity * thin, pane.width, pane.height);
      sprites.lines(bright, Math.min(1, look.linkOpacity * 1.4 * thin * 1.3), pane.width, pane.height);
      return;
    }
    context.strokeStyle = '#fff';
    context.globalAlpha = look.linkOpacity;
    context.lineWidth = look.linkWidth;
    context.stroke(calm);
    context.globalAlpha = Math.min(1, look.linkOpacity * 1.4);
    context.lineWidth = look.linkWidth * 1.3;
    context.stroke(bright);
    if (banded) context.restore();
  }

  await calm();
  build(); // 그림을 읽을 수 없으면 여기서 멈추고 원래 그림이 남는다.
  host.append(canvas);
  host.style.setProperty('--art', look.art);
  host.classList.add('has-glyphs');

  let visible = false;
  let running = false;
  let previous = 0;

  function frame(now) {
    if (!visible || stillness.matches) {
      running = false;
      return;
    }
    requestAnimationFrame(frame);
    if (!look.bands && now - previous < 1000 / (compact.matches ? Math.min(COMPACT_FPS, look.fps) : look.fps) - 4 && !(frameBox && leaving())) return; // bands 그림은 매 장면 한 띠씩
    previous = now;
    pointer.power += (pointer.target - pointer.power) * 0.12;
    pointer.x += ((pointer.nextX ?? 0) - pointer.x) * 0.3;
    pointer.y += ((pointer.nextY ?? 0) - pointer.y) * 0.3;
    draw(now / 1000);
  }

  function start() {
    if (running) return;
    if (stillness.matches) {
      draw(0, true); // '동작 줄이기'에서는 멈춘 그림 한 장
      return;
    }
    running = true;
    requestAnimationFrame(frame);
  }

  // data-span="2"처럼 여러 섹션이 함께 쓰는 그림은, 그중 하나라도 보이면 움직인다.
  const sections = [host.closest('section, .story')];
  while (sections.length < Number(host.dataset.span ?? 1)) sections.push(sections.at(-1).nextElementSibling);
  const onScreen = new Set();
  const watcher = new IntersectionObserver((entries) => {
    // 옆 장은 화면 가장자리에 맞닿기만 해도 isIntersecting이 참이라, 실제로 보이는 넓이로 판단한다.
    for (const entry of entries) onScreen[entry.intersectionRatio > 0 ? 'add' : 'delete'](entry.target);
    const shown = onScreen.size > 0;
    if (shown && !visible) entered = performance.now() / 1000; // 들어올 때마다 봉오리부터
    visible = shown;
    if (visible) start();
  }, { threshold: [0, 0.001] });
  for (const section of sections) watcher.observe(section);
  draw(performance.now() / 1000, true);
  let framed = frameBox?.clientHeight;
  const sizes = new ResizeObserver(() => {
    if (host.clientWidth === width && host.clientHeight === height && frameBox?.clientHeight === framed) return; // 지켜보기 시작할 때도 불리므로 두 번 만들지 않는다.
    framed = frameBox?.clientHeight;
    build();
    draw(performance.now() / 1000, true);
  });
  sizes.observe(host);
  if (frameBox) sizes.observe(frameBox);
  stillness.addEventListener('change', start);
}

for (const host of document.querySelectorAll('[data-glyphs]')) {
  drawWithGlyphs(host).catch((error) => console.warn('기호 그림을 만들지 못해 원래 그림을 보여준다.', error));
}
