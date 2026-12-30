// AI의 답 뒤에 그리는 파동 간섭 무늬. 흩뿌린 알갱이 가운데 물결이 크게 출렁이는 자리만 보인다.
// 몇 군데에서 퍼지는 물결이 겹쳐 무늬를 만든다. 물결이 시작되는 자리와 세기, 진동수를 때때로
// 새로 정하고 그쪽으로 서서히 옮겨 가므로 같은 무늬가 되풀이되지 않는다.
// 화면에 보일 때만 움직인다.
(() => {
  const holder = document.querySelector('.ask__waves');
  if (!holder) return;

  const glow = holder.appendChild(document.createElement('canvas'));
  glow.className = 'ask__glow';
  const glowContext = glow.getContext('2d');
  const canvas = holder.appendChild(document.createElement('canvas'));
  const context = canvas.getContext('2d');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');

  const COUNT = 60000;       // 뿌리는 알갱이 수
  const CROWD = 1.15;        // 1보다 클수록 안쪽에 더 몰린다(0.5면 고르게)
  const SHAKE = 1.8;         // 알갱이가 떠는 폭(px)
  const SHAKE_SPEED = 34;    // 떠는 빠르기
  const SOURCES = 6;         // 물결이 시작되는 곳의 최대 수
  const LOW = 9;             // 가장 성긴 무늬의 진동수
  const HIGH = 46;           // 가장 촘촘한 무늬의 진동수
  const CHANGE = [3.5, 7];   // 새 모양을 정하는 간격(초)
  const EASE = 2.6;          // 새 모양으로 옮겨 가는 데 걸리는 정도(초). 클수록 천천히
  const FLOW = 2.6;          // 물결이 퍼지는 빠르기
  const COLORS = ['rgba(217, 119, 87, 0.9)', 'rgba(240, 150, 115, 0.75)'];

  // 알갱이의 자리(반지름 1인 원 안)와, 각 시작점까지의 거리는 한 번만 계산한다.
  const x = new Float32Array(COUNT);
  const y = new Float32Array(COUNT);
  const limit = new Float32Array(COUNT); // 이 값보다 크게 출렁이는 자리에서만 보인다.
  const wobble = new Float32Array(COUNT); // 알갱이마다 다른 떨림의 시작점
  const dot = new Float32Array(COUNT);    // 크기 배율: 안쪽은 굵고 바깥은 잘다
  for (let i = 0; i < COUNT; i++) {
    const r = Math.random() ** CROWD;
    const a = Math.random() * Math.PI * 2;
    x[i] = r * Math.cos(a);
    y[i] = r * Math.sin(a);
    wobble[i] = Math.random() * Math.PI * 2;
    dot[i] = 1.25 - r * 0.6;
    const edge = Math.max(0, (r - 0.55) / 0.45); // 가장자리로 갈수록 드문드문해진다.
    limit[i] = 0.02 + Math.random() * Math.random() * 0.26 + r * r * 0.12 + edge * edge * 0.5;
  }

  // 다음 모양: 대칭인 배치(꽃 모양)와 흩어진 배치를 섞는다. 세기가 0인 곳은 쉰다.
  const between = (min, max) => min + Math.random() * (max - min);
  function nextShape() {
    const count = 3 + Math.floor(Math.random() * (SOURCES - 2));
    const symmetric = Math.random() < 0.5;
    const turn = Math.random() * Math.PI * 2;
    const spread = between(0.18, 0.55);
    return {
      k: between(LOW, HIGH),
      sources: Array.from({ length: SOURCES }, (_, s) => {
        const angle = symmetric ? turn + (s / count) * Math.PI * 2 : Math.random() * Math.PI * 2;
        const reach = symmetric ? spread : between(0.05, 0.65);
        return { x: reach * Math.cos(angle), y: reach * Math.sin(angle), w: s < count ? 1 : 0 };
      }),
    };
  }

  const shape = nextShape();
  let target = nextShape();
  let changeAt = between(...CHANGE);

  function morph(passed) {
    changeAt -= passed;
    if (changeAt <= 0) {
      target = nextShape();
      changeAt = between(...CHANGE);
    }
    const amount = 1 - Math.exp(-passed / EASE);
    shape.k += (target.k - shape.k) * amount;
    shape.sources.forEach((source, s) => {
      for (const key of ['x', 'y', 'w']) source[key] += (target.sources[s][key] - source[key]) * amount;
    });
  }

  // 코사인은 한 장면에 수십만 번 쓰므로 표로 만들어 두고 찾아 쓴다.
  const TABLE = 4096; // 2의 거듭제곱
  const STEP = TABLE / (Math.PI * 2);
  const cosine = Float32Array.from({ length: TABLE }, (_, i) => Math.cos(i / STEP));
  const FPS = 60;

  let time = 7;
  let last = 0;
  let frame = 0;
  let ratio = 1;

  function draw() {
    const { width, height } = canvas;
    context.clearRect(0, 0, width, height);
    const narrow = holder.clientWidth <= 960;
    const centerX = width * (narrow ? 0.62 : 0.68); // 글을 피해 오른쪽에 둔다.
    const centerY = height * (narrow ? 0.76 : 0.52);
    const radius = Math.min(height * 0.52, width * 0.55);
    const k = shape.k;
    const active = shape.sources.filter((source) => source.w > 0.01);
    const total = active.reduce((sum, source) => sum + source.w, 0) || 1;
    const phase = time * FLOW;
    const size = Math.max(1, 2.3 * ratio * (holder.clientWidth / 1440) ** 0.5);
    const paths = COLORS.map(() => new Path2D());
    const shake = still.matches ? 0 : SHAKE * ratio;
    const beat = time * SHAKE_SPEED;

    const count = active.length;
    const sx = Float64Array.from(active, (source) => source.x);
    const sy = Float64Array.from(active, (source) => source.y);
    const sw = Float64Array.from(active, (source) => source.w);

    for (let i = 0; i < COUNT; i++) {
      let sum = 0;
      for (let s = 0; s < count; s++) {
        const dx = x[i] - sx[s];
        const dy = y[i] - sy[s];
        sum += sw[s] * cosine[((Math.sqrt(dx * dx + dy * dy) * k - phase) * STEP) & (TABLE - 1)];
      }
      const height2 = (sum / total) ** 2;
      if (height2 < limit[i]) continue;
      // 크게 출렁이는 자리일수록 더 떤다.
      const reach = shake * (0.4 + height2);
      const px = centerX + x[i] * radius + Math.sin(beat + wobble[i]) * reach;
      const py = centerY + y[i] * radius + Math.cos(beat * 1.27 + wobble[i] * 3) * reach;
      paths[i & 1].rect(px, py, size * dot[i], size * dot[i]);
    }
    paths.forEach((path, i) => {
      context.fillStyle = COLORS[i];
      context.fill(path);
    });
    // 작게 줄인 그림을 뒤에 늘려 깔면 알갱이 둘레가 은은하게 빛난다.
    glowContext.clearRect(0, 0, glow.width, glow.height);
    glowContext.drawImage(canvas, 0, 0, glow.width, glow.height);
  }

  function step(now) {
    frame = requestAnimationFrame(step);
    if (now - last < 1000 / FPS - 3) return; // 120Hz 화면에서도 초당 60장이면 충분하다.
    const passed = Math.min(50, now - last) / 1000;
    time += passed;
    last = now;
    morph(passed);
    draw();
  }

  function resize() {
    ratio = Math.min(matchMedia('(max-width: 960px)').matches ? 1.5 : 2, window.devicePixelRatio || 1);
    canvas.width = Math.round(holder.clientWidth * ratio);
    canvas.height = Math.round(holder.clientHeight * ratio);
    glow.width = Math.round(holder.clientWidth / 5);
    glow.height = Math.round(holder.clientHeight / 5);
    draw();
  }

  new ResizeObserver(resize).observe(holder);
  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (!entry.isIntersecting || still.matches) {
      draw();
      return;
    }
    last = performance.now();
    frame = requestAnimationFrame(step);
  }).observe(holder);
})();
