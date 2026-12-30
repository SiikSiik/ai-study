// ---------- 열화상의 일렁임 ----------
// 마우스를 올려 둔 동안 열화상 그림을 WebGL로 다시 그려, 열기가 오른쪽 위로 흘러가며 일렁이게 한다.
// 나타나고 사라지는 것은 style.css의 .example__thermal.
// WebGL을 쓸 수 없거나(index.html을 더블클릭해 연 경우 포함) '동작 줄이기'를 켰으면 멈춘 그림이 보인다.
const HEAT = {
  animate: true,  // true면 올려 둔 동안 일렁인다. false면 열이 번진 멈춘 그림.
  wobble: 0.014, // 윤곽이 흔들리는 정도 (그림 너비에 대한 비율)
  flow: 0.2,     // 색이 오르내리는 정도 (0~1, 색 띠 전체가 1)
  speed: 1,      // 일렁이는 빠르기
  bleed: 3.2,      // 뜨거운 곳의 열이 주변으로 번지는 정도
  reach: 0.085,   // 번지는 거리 (그림 너비에 대한 비율)
};

const HEAT_VERTEX = `
attribute vec2 position;
varying vec2 uv;
void main() {
  uv = vec2(position.x + 1.0, 1.0 - position.y) * 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

// 그림의 R에는 열의 세기, G에는 뜨거운 곳을 넓게 흐린 값이 들어 있다(heatPixels).
// 흐르는 얼룩만큼 올리고 내리고 번진 열을 더한 뒤, tools/thermal.swift와 같은 색 띠(Spectral)로 칠한다.
const HEAT_FRAGMENT = `
precision mediump float;
varying vec2 uv;
uniform sampler2D image;
uniform float time, wobble, flow, bleed, reach, aspect;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

vec3 stop(int i) {
  if (i == 0) return vec3(94, 79, 162) / 255.0;
  if (i == 1) return vec3(50, 136, 189) / 255.0;
  if (i == 2) return vec3(102, 194, 165) / 255.0;
  if (i == 3) return vec3(171, 221, 164) / 255.0;
  if (i == 4) return vec3(230, 245, 152) / 255.0;
  if (i == 5) return vec3(255, 255, 191) / 255.0;
  if (i == 6) return vec3(254, 224, 139) / 255.0;
  if (i == 7) return vec3(253, 174, 97) / 255.0;
  if (i == 8) return vec3(244, 109, 67) / 255.0;
  if (i == 9) return vec3(213, 62, 79) / 255.0;
  return vec3(158, 1, 66) / 255.0;
}

vec3 paint(float heat) {
  float p = clamp(heat, 0.0, 1.0) * 10.0;
  vec3 color = stop(0);
  for (int i = 0; i < 10; i++) {
    color = mix(color, stop(i + 1), clamp(p - float(i), 0.0, 1.0));
  }
  return color;
}

void main() {
  // 가로세로 비율을 맞춘 좌표. 흐르는 방향이 그림 모양에 상관없이 45도가 된다.
  vec2 p = uv * vec2(aspect, 1.0);
  // 좌표를 왼쪽 아래로 밀면 무늬는 오른쪽 위로 흘러간다. (uv의 y는 아래쪽이 +)
  vec2 drift = vec2(-1.0, 1.0) * time;

  vec2 q = p * 7.0 + drift * 0.9;
  vec2 shake = vec2(noise(q), noise(q + 19.0)) - 0.5;
  vec2 at = uv + shake * wobble * 2.0;
  float heat = texture2D(image, at).r;

  // 열 번짐: 왼쪽 아래의 열을 끌어와, 뜨거운 곳에서 오른쪽 위로 피어오르게 한다.
  vec2 back = vec2(-1.0, aspect) * reach;
  vec2 lick = shake * reach * 1.6;
  float aura = texture2D(image, at + lick).g;
  aura = max(aura, texture2D(image, at + back * 0.8 + lick).g * 0.85);
  aura = max(aura, texture2D(image, at + back * 1.7 + lick * 1.5).g * 0.65);
  float breathe = 0.65 + 0.7 * noise(p * 3.5 + drift * 0.9);

  // 빠르기가 다른 큰 얼룩과 작은 얼룩
  float blot = noise(p * 4.0 + drift * 0.8) * 0.65
             + noise(p * 9.0 + drift * 2.2) * 0.35;
  heat += (blot - 0.5) * flow * 2.0;
  heat += aura * bleed * breathe * (1.0 - smoothstep(0.4, 0.72, heat)); // 뜨거운 곳은 그대로 두어 형태를 살린다.
  gl_FragColor = vec4(paint(heat), 1.0);
}`;

// 색 띠의 색들. 그림의 색에서 열의 세기(0~1)를 거꾸로 읽는 데 쓴다.
const HEAT_STOPS = [
  [94, 79, 162], [50, 136, 189], [102, 194, 165], [171, 221, 164], [230, 245, 152], [255, 255, 191],
  [254, 224, 139], [253, 174, 97], [244, 109, 67], [213, 62, 79], [158, 1, 66],
];

function heatOf(r, g, b) {
  let best = Infinity;
  let heat = 0;
  for (let i = 0; i < 10; i++) {
    const [ar, ag, ab] = HEAT_STOPS[i];
    const dr = HEAT_STOPS[i + 1][0] - ar;
    const dg = HEAT_STOPS[i + 1][1] - ag;
    const db = HEAT_STOPS[i + 1][2] - ab;
    const t = Math.min(1, Math.max(0, ((r - ar) * dr + (g - ag) * dg + (b - ab) * db) / (dr * dr + dg * dg + db * db)));
    const d = (r - ar - dr * t) ** 2 + (g - ag - dg * t) ** 2 + (b - ab - db * t) ** 2;
    if (d < best) {
      best = d;
      heat = (i + t) / 10;
    }
  }
  return heat;
}

// 가로, 세로로 한 번씩 평균을 내어 흐린다.
function boxBlur(values, width, height, radius) {
  const pass = (source, lines, length, step, stride) => {
    const result = new Float32Array(source.length);
    for (let line = 0; line < lines; line++) {
      const at = (i) => source[line * stride + Math.min(length - 1, Math.max(0, i)) * step];
      let sum = 0;
      for (let i = -radius; i <= radius; i++) sum += at(i);
      for (let i = 0; i < length; i++) {
        result[line * stride + i * step] = sum / (2 * radius + 1);
        sum += at(i + radius + 1) - at(i - radius);
      }
    }
    return result;
  };
  return pass(pass(values, height, width, 1, width), width, height, width, 1);
}

// 열화상 그림을 읽어 R에 열의 세기, G에 번질 열을 담는다. 파일로 직접 열면 읽기가 막혀 오류가 난다.
function heatPixels(image, width, height) {
  const board = document.createElement('canvas');
  board.width = width;
  board.height = height;
  const context = board.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0, width, height);
  const pixels = context.getImageData(0, 0, width, height);
  const { data } = pixels;

  const heat = new Float32Array(width * height);
  for (let i = 0; i < heat.length; i++) heat[i] = heatOf(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);

  const radius = Math.round(width * 0.05);
  let aura = heat.map((value) => Math.max(0, value - 0.55)); // 주황보다 뜨거운 곳만 번진다.
  for (let i = 0; i < 2; i++) aura = boxBlur(aura, width, height, radius);

  for (let i = 0; i < heat.length; i++) {
    data[i * 4] = heat[i] * 255;
    data[i * 4 + 1] = Math.min(255, aura[i] * 255);
    data[i * 4 + 2] = 0;
  }
  return pixels;
}

// 그림을 올린 캔버스와, 한 장을 그리는 함수를 돌려준다. 만들 수 없으면 null.
function createHeatCanvas(image) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true });
  if (!gl) return null;

  const scale = Math.min(1, 700 / image.naturalWidth); // 화면에 보이는 크기면 충분하다
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, HEAT_VERTEX], [gl.FRAGMENT_SHADER, HEAT_FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) {
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  }
  try {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, heatPixels(image, canvas.width, canvas.height));
  } catch {
    return null; // 파일로 직접 열면 브라우저가 그림 읽기를 막는다.
  }

  gl.viewport(0, 0, canvas.width, canvas.height);
  const uniform = (name) => gl.getUniformLocation(program, name);
  const time = uniform('time');
  const wobble = uniform('wobble');
  const flow = uniform('flow');
  gl.uniform1f(uniform('aspect'), canvas.width / canvas.height);
  const bleed = uniform('bleed');
  gl.uniform1f(uniform('reach'), HEAT.reach);
  const draw = (seconds, strength) => {
    gl.uniform1f(time, seconds * HEAT.speed);
    gl.uniform1f(wobble, HEAT.wobble * strength);
    gl.uniform1f(flow, HEAT.flow * strength);
    gl.uniform1f(bleed, HEAT.bleed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  draw(0, 0);
  return { canvas, draw };
}

const still = window.matchMedia('(prefers-reduced-motion: reduce)');

for (const figure of document.querySelectorAll('.example__photo')) {
  const image = figure.querySelector('.example__thermal');
  let heat = null;
  let frame = 0;
  let coolAt = 0; // 마우스가 나간 뒤 이 시각까지만 더 그린다.

  const upgrade = async () => {
    await image.decode().catch(() => {});
    await calm(); // 스크롤이 쉬는 틈에 한다(main.js).
    heat = createHeatCanvas(image);
    if (!heat) return;
    heat.canvas.className = 'example__thermal';
    heat.canvas.setAttribute('aria-hidden', 'true');
    image.replaceWith(heat.canvas);
  };
  image.loading = 'eager';
  if (image.complete && image.naturalWidth) upgrade();
  else image.addEventListener('load', upgrade, { once: true });

  const tick = (now) => {
    if (coolAt && now > coolAt) {
      frame = 0;
      return;
    }
    heat.draw(now / 1000, 1);
    frame = requestAnimationFrame(tick);
  };
  const warm = () => {
    coolAt = 0;
    if (HEAT.animate && heat && !frame && !still.matches) frame = requestAnimationFrame(tick);
  };
  const cool = () => { coolAt = performance.now() + 1000; }; // 사라지는 0.6초 동안은 계속 움직인다.

  for (const type of ['pointerenter', 'pointerdown', 'focus']) figure.addEventListener(type, warm);
  figure.addEventListener('pointerleave', () => { if (document.activeElement !== figure) cool(); });
  figure.addEventListener('blur', cool);
}
