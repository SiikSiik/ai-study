// 나의 답 뒤의 선 그림. 크기가 같은 원 여러 개가 저마다 점을 달고 모였다가 흩어지며 모양을 바꾼다.
// 겹친 고리 → 꽃(점이 가운데로 모임) → 여섯 묶음 → 흩어진 꽃 → 한 줄 → 흩어진 꽃, 다시 처음으로.
(function () {
  const holder = document.querySelector('.ask__orbs');
  if (!holder) return;

  const COUNT = 90;    // 원의 수
  const BUNDLES = 6;   // 묶음 모양의 묶음 수(COUNT의 약수)
  const DOT = 3;       // 점의 반지름(px)
  const DOTS = 1;      // 원 하나에 달린 점의 수
  const HOLD = 1.4;    // 한 모양에 머무는 시간(초)
  const MOVE = 4.4;    // 다음 모양으로 옮겨 가는 시간(초)
  const FOCUS = 9;     // 흐려졌다 돌아오는 간격(초)
  const SPIN = 0.12;   // 전체가 도는 빠르기
  // 가운데에서 바깥으로 옅어지는 진하기: [위치, 불투명도]
  const INK = '#fff'; // 점
  const FADE = [[0, 0.85], [0.35, 0.55], [0.65, 0.25], [1, 0.07]];

  // 깊이가 다른 세 겹. 평소에는 또렷하고 때때로 초점이 나가듯 흐려진다. blur는 가장 흐릴 때의 값(px).
  const LAYERS = [
    { name: 'far', blur: 5 },
    { name: 'mid', blur: 2.4 },
    { name: 'near', blur: 0.8 },
  ].map((layer) => {
    const canvas = holder.appendChild(document.createElement('canvas'));
    canvas.className = `ask__depth-${layer.name}`;
    return { ...layer, canvas, context: canvas.getContext('2d') };
  });
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');

  const TURN = Math.PI * 2;

  // 점의 빛: 한 번만 그려 두고 점마다 찍는다.
  const halo = document.createElement('canvas');
  halo.width = halo.height = 64;
  const haloContext = halo.getContext('2d');
  const shine = haloContext.createRadialGradient(32, 32, 0, 32, 32, 32);
  shine.addColorStop(0, 'rgba(255, 255, 255, 0.7)');
  shine.addColorStop(0.3, 'rgba(255, 255, 255, 0.22)');
  shine.addColorStop(1, 'rgba(255, 255, 255, 0)');
  haloContext.fillStyle = shine;
  haloContext.fillRect(0, 0, 64, 64);
  // 모양마다 i번째 원의 중심(반지름 = 1 기준)과 점이 놓이는 각도를 돌려준다.
  const ring = (i, spin, distance, dot) => {
    const a = (i / COUNT) * TURN + spin;
    return { x: Math.cos(a) * distance, y: Math.sin(a) * distance, dot: a + dot };
  };
  const SHAPES = [
    (i, spin) => ring(i, spin, 0.45, 0),
    (i, spin) => ring(i, spin, 1, Math.PI),
    // 여섯 묶음: 이웃한 원끼리 한 묶음이 되어, 둥근 모양에서 제 자리 가까이로 모인다.
    // around가 붙은 모양으로 오갈 때는 가운데를 중심으로 3분의 1 바퀴 돌면서 바뀐다.
    // (그림이 3·6방향으로 같아서, 돌아간 채로 다음 모양에 이어져도 티가 나지 않는다.)
    (i, spin) => {
      const each = COUNT / BUNDLES;
      const place = ((Math.floor(i / each) + 0.5) / BUNDLES) * TURN + spin;
      const turn = ((i % each) / each) * TURN + place;
      return {
        x: Math.cos(place) * 1.25 + Math.cos(turn) * 0.07,
        y: Math.sin(place) * 1.25 + Math.sin(turn) * 0.07,
        dot: turn,
        size: 0.44,
        around: true,
      };
    },
    (i, spin) => ring(i, spin, 0.86, Math.PI * 0.86),
    // 한 줄 모양은 늘 흐림을 함께 준다(blur).
    (i) => ({ x: 1.4 - (Math.floor(i / 2) / (COUNT / 2 - 1)) * 2.9, y: 0, dot: i % 2 ? Math.PI : 0, blur: 0.8 }),
  ];


  const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);

  // 두 각도의 차이. 전체가 도는 동안 반 바퀴 경계를 넘어 반대쪽으로 튀지 않도록,
  // 구간이 시작할 때의 방향(first)을 기준으로 이어서 잰다.
  const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
  const turnBy = (first, now) => {
    const base = wrap(first + 0.001);
    return base + wrap(now - base);
  };

  let time = 0, last = 0, frame = 0, ratio = 1;
  let softness = 0; // 지금 모양이 요구하는 흐림(0~1)

  function draw() {
    const { width, height } = LAYERS[0].canvas;

    const narrow = holder.clientWidth <= 960;
    const centerX = width * (narrow ? 0.5 : 0.7);
    const centerY = height * (narrow ? 0.76 : 0.52);
    const radius = narrow ? Math.min(width * 0.3, height * 0.15) : Math.min(height * 0.28, width * 0.18);

    const step = time / (HOLD + MOVE);
    const from = SHAPES[Math.floor(step) % SHAPES.length];
    const to = SHAPES[(Math.floor(step) + 1) % SHAPES.length];
    const local = (step % 1) * (HOLD + MOVE);
    const spin = time * SPIN;
    const spin0 = Math.floor(step) * (HOLD + MOVE) * SPIN; // 이 구간이 시작할 때

    for (const { context } of LAYERS) {
      context.clearRect(0, 0, width, height);
      const fade = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius * 2.1);
      for (const [at, alpha] of FADE) fade.addColorStop(at, `rgba(255, 255, 255, ${alpha})`);
      context.strokeStyle = fade;
      context.lineWidth = 0.8 * ratio;
    }

    softness = 0;
    for (let i = 0; i < COUNT; i++) {
      const { context } = LAYERS[i % LAYERS.length];
      const dots = LAYERS[1].context; // 점은 한 겹에 모아 크기와 흐림이 모두 같다.
      const a = from(i, spin);
      const b = to(i, spin);
      const a0 = from(i, spin0);
      const b0 = to(i, spin0);
      // 원마다 조금씩 늦게 출발해 물결처럼 따라간다. 돌 때는 묶음 안에서만 차이를 둔다.
      const around = a.around || b.around;
      const lag = around ? (i % (COUNT / BUNDLES)) / (COUNT / BUNDLES) : i / COUNT;
      const amount = smooth(Math.min(1, Math.max(0, (local - HOLD - lag * 0.6) / (MOVE - 0.6))));
      let ox = a.x + (b.x - a.x) * amount;
      let oy = a.y + (b.y - a.y) * amount;
      // 돌 때는 원의 자리와 점을 함께 돌린다. 점까지 같이 돌아야 다음 모양에 그대로 이어진다.
      const extra = around ? (TURN / 3) * amount : 0;
      if (around) {
        // 중심에서의 거리와 각도를 따로 옮긴다.
        const start = Math.atan2(a.y, a.x);
        const gap = turnBy(Math.atan2(b0.y, b0.x) - Math.atan2(a0.y, a0.x), Math.atan2(b.y, b.x) - start);
        const angle = start + gap * amount + extra;
        const far = Math.hypot(a.x, a.y) + (Math.hypot(b.x, b.y) - Math.hypot(a.x, a.y)) * amount;
        ox = Math.cos(angle) * far;
        oy = Math.sin(angle) * far;
      }
      const x = centerX + ox * radius;
      const y = centerY + oy * radius;
      // 점은 테두리를 따라 가까운 쪽으로 돌아간다.
      const dot = a.dot + turnBy(b0.dot - a0.dot, b.dot - a.dot) * amount + extra;

      // 원의 크기와 흐림도 모양 사이를 옮겨 간다.
      const r = radius * ((a.size ?? 1) + ((b.size ?? 1) - (a.size ?? 1)) * amount);
      softness += ((a.blur ?? 0) + ((b.blur ?? 0) - (a.blur ?? 0)) * amount) / COUNT;

      context.beginPath();
      context.arc(x, y, r, 0, TURN);
      context.stroke();
      for (let n = 0; n < DOTS; n++) {
        const at = dot + (n / DOTS) * TURN;
        const px = x + Math.cos(at) * r;
        const py = y + Math.sin(at) * r;
        const size = DOT * ratio;
        // 점마다 다른 박자로 빛이 밝아졌다 잦아든다. 크기는 그대로다.
        const pulse = 0.5 + 0.5 * Math.sin(time * 2.4 + (i % (COUNT / 3)) * 1.7 + n * 2.9);
        const glow = size * 6;
        dots.globalAlpha = 0.3 + pulse * 0.7;
        dots.drawImage(halo, px - glow, py - glow, glow * 2, glow * 2);
        dots.globalAlpha = 1;
        dots.fillStyle = INK;
        dots.beginPath();
        dots.arc(px, py, size, 0, TURN);
        dots.fill();
      }
    }
  }

  // 겹마다 조금씩 늦게 흐려져 초점이 앞뒤로 옮겨 가는 것처럼 보인다.
  function focus() {
    LAYERS.forEach(({ canvas, blur }, i) => {
      const wave = Math.sin((time / FOCUS) * TURN - Math.PI / 2 - i * 0.45);
      const amount = Math.max(softness, smooth(Math.max(0, wave - 0.3) / 0.7)) * blur;
      const filter = amount < 0.1 ? '' : `blur(${amount.toFixed(1)}px)`;
      if (canvas.style.filter !== filter) canvas.style.filter = filter;
    });
  }

  function step(now) {
    // 첫 프레임의 시각이 last보다 이를 수 있다. 시간이 음수가 되면 모양을 찾지 못한다.
    time += Math.max(0, Math.min(50, now - last)) / 1000;
    last = now;
    draw();
    focus();
    frame = requestAnimationFrame(step);
  }

  function resize() {
    ratio = Math.min(1.5, window.devicePixelRatio || 1);
    for (const { canvas } of LAYERS) {
      canvas.width = Math.round(holder.clientWidth * ratio);
      canvas.height = Math.round(holder.clientHeight * ratio);
    }
    draw();
  }

  new ResizeObserver(resize).observe(holder);

  // 화면에 보일 때만 움직인다.
  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (!entry.isIntersecting) return;
    if (still.matches) {
      time = HOLD + MOVE; // 꽃 모양에서 멈춘다.
      draw();
      return;
    }
    last = performance.now();
    frame = requestAnimationFrame(step);
  }).observe(holder);
})();
