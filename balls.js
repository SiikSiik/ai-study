// '디자이너의 태도' 화면: 색색의 원이 위에서 떨어져 화면 가득 쌓인다. 마우스가 다가가면 밀려나며
// 서로 튕긴다. 캔버스는 글 뒤에 깐다.
(() => {
  const section = document.querySelector('.attitude');
  if (!section) return;

  // 붉은 계열(주황·분홍)과 푸른 계열(파랑·청록·초록)의 균형을 맞춘다. 노랑은 둘 사이를 잇는다.
  const COLORS = ['#68b9e8', '#f8d56c', '#74c87d', '#f6a36c', '#62c6bd', '#f2769f', '#ef6c63']; // 채도는 핑크에 맞춘다
  const FILL = 0.82;       // 원이 차지하는 넓이 (화면 대비). 클수록 더 가득 찬다
  const COUNT = 55;        // 원의 대략적인 수 (좁은 화면은 40)
  const POUR = 2.4;        // 모두 떨어지기까지(초)
  const GRAVITY = 2400;    // px/s²
  const STEPS = 6;         // 한 장면을 나눠 계산하는 횟수. 많을수록 덜 겹친다
  const REACH = 200;       // 마우스가 미는 거리(px)
  const PUSH = 42000;      // 미는 세기(px/s²)

  const canvas = document.createElement('canvas');
  canvas.className = 'attitude__balls';
  canvas.setAttribute('aria-hidden', 'true');
  const context = canvas.getContext('2d');
  section.append(canvas);

  // 세로 골 유리. 원 그림을 작게 줄여 흐리게 만든 뒤, 골마다 더 넓은 폭을 눌러 담아 굴절처럼 보이게 한다.
  const glass = section.querySelector('.attitude__glass');
  const fluted = document.createElement('canvas');
  const flutedContext = fluted.getContext('2d');
  const small = document.createElement('canvas');
  const smallContext = small.getContext('2d');
  glass.append(fluted);
  glass.classList.add('is-fluted');

  function flute() {
    const w = glass.clientWidth;
    const h = glass.clientHeight;
    if (!w || !h) return;
    const rib = width < 960 ? 54 : Math.max(72, Math.round(width / 14));
    if (fluted.width !== w || fluted.height !== h) {
      fluted.width = w;
      fluted.height = h;
      glass.style.setProperty('--rib', `${rib}px`);
    }
    // 가로보다 세로를 더 많이 줄여야 색이 위아래로 길게 번진다.
    const sw = Math.ceil(width / 8);
    const sh = Math.ceil(height / 24);
    if (small.width !== sw || small.height !== sh) {
      small.width = sw;
      small.height = sh;
    }
    smallContext.fillStyle = getComputedStyle(section).backgroundColor;
    smallContext.fillRect(0, 0, sw, sh);
    smallContext.imageSmoothingQuality = 'high';
    smallContext.filter = 'blur(2px)'; // 계단 모양이 보이지 않게 한 번 더 부드럽게. 지원하지 않으면 무시된다.
    smallContext.drawImage(canvas, 0, 0, sw, sh);
    smallContext.filter = 'none';
    flutedContext.imageSmoothingQuality = 'high';
    const span = rib * 2; // 골 하나에 담는 폭
    for (let x = 0; x < w; x += rib) {
      const from = Math.min(width - span, Math.max(0, x + rib / 2 - span / 2));
      flutedContext.drawImage(
        small,
        (from / width) * sw, (glass.offsetTop / height) * sh, (span / width) * sw, (h / height) * sh,
        x, 0, rib, h,
      );
    }
  }

  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: -1e4, y: -1e4 };

  let balls = [], width = 0, height = 0, ratio = 1;
  let time = 0, last = 0, frame = 0, playing = false;

  function reset() {
    width = section.clientWidth;
    height = section.clientHeight;
    if (!width || !height) return;
    ratio = Math.min(matchMedia('(max-width: 960px)').matches ? 1.5 : 2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);

    const count = width < 960 ? 40 : COUNT;
    const base = Math.sqrt((width * height * FILL) / (count * Math.PI));
    balls = [];
    let deck = [];
    for (let area = 0; area < width * height * FILL;) {
      const r = base * (0.55 + Math.random() ** 1.6 * 0.95);
      area += Math.PI * r * r;
      // 색은 한 벌씩 섞어 나눠 준다. 그냥 무작위로 고르면 한 색이 몰려 보인다.
      if (!deck.length) deck = [...COLORS].sort(() => Math.random() - 0.5);
      balls.push({ r, color: deck.pop() });
    }
    balls.forEach((ball, i) => {
      ball.at = (i / balls.length) * POUR; // 떨어지기 시작하는 시각
      ball.x = ball.r + Math.random() * (width - ball.r * 2);
      ball.y = -ball.r - Math.random() * ball.r * 2;
      ball.px = ball.x - (Math.random() - 0.5) * 2;
      ball.py = ball.y - 3;
    });
    time = 0;
  }

  // 위치를 옮기고 겹친 만큼 서로 밀어낸다(Verlet). 속도는 직전 위치와의 차이다.
  function step(dt) {
    time += dt;
    const live = balls.filter((ball) => ball.at <= time);
    const limit = 2200 * dt;
    let largest = 1;
    for (const ball of live) {
      largest = Math.max(largest, ball.r);
      let vx = (ball.x - ball.px) * 0.998;
      let vy = (ball.y - ball.py) * 0.998;
      let ax = 0;
      let ay = GRAVITY;
      const dx = ball.x - pointer.x;
      const dy = ball.y - pointer.y;
      const distance = Math.hypot(dx, dy) || 1;
      const reach = REACH + ball.r;
      if (distance < reach) {
        const force = PUSH * (1 - distance / reach);
        ax += (dx / distance) * force;
        ay += (dy / distance) * force;
      }
      const speed = Math.hypot(vx, vy);
      if (speed > limit) {
        vx *= limit / speed;
        vy *= limit / speed;
      }
      ball.px = ball.x;
      ball.py = ball.y;
      ball.x += vx + ax * dt * dt;
      ball.y += vy + ay * dt * dt;
    }

    const size = largest * 2;
    const cells = new Map();
    for (const ball of live) {
      const col = Math.floor(ball.x / size);
      const row = Math.floor(ball.y / size);
      for (let i = col - 1; i <= col + 1; i++) {
        for (let j = row - 1; j <= row + 1; j++) {
          for (const other of cells.get(i * 4096 + j) ?? []) collide(ball, other);
        }
      }
      const key = col * 4096 + row;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(ball);
    }

    for (const ball of live) {
      // 벽과 바닥에 닿으면 조금 튕겨 나온다.
      if (ball.x < ball.r || ball.x > width - ball.r) {
        const wall = ball.x < ball.r ? ball.r : width - ball.r;
        ball.px = wall + (ball.x - ball.px) * 0.4;
        ball.x = wall;
      }
      if (ball.y > height - ball.r) {
        const floor = height - ball.r;
        ball.px = ball.x - (ball.x - ball.px) * 0.9;
        ball.py = floor + (ball.y - ball.py) * 0.3;
        ball.y = floor;
      }
    }
  }

  function collide(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const min = a.r + b.r;
    const square = dx * dx + dy * dy;
    if (square >= min * min || !square) return;
    const distance = Math.sqrt(square);
    const overlap = ((min - distance) / distance) * 0.8;
    const share = (b.r * b.r) / (a.r * a.r + b.r * b.r); // 큰 원일수록 덜 밀린다.
    a.x += dx * overlap * share;
    a.y += dy * overlap * share;
    b.x -= dx * overlap * (1 - share);
    b.y -= dy * overlap * (1 - share);
  }

  function draw() {
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    for (const ball of balls) {
      if (ball.at > time) continue;
      context.fillStyle = ball.color;
      context.beginPath();
      context.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      context.fill();
    }
    flute();
  }

  function tick(now) {
    const dt = Math.max(0, Math.min(1 / 30, (now - last) / 1000));
    last = now;
    for (let i = 0; i < STEPS; i++) step(dt / STEPS);
    draw();
    frame = requestAnimationFrame(tick);
  }

  // 화면에 들어올 때마다 처음부터 다시 떨어진다.
  function play() {
    if (playing) return;
    playing = true;
    reset();
    if (still.matches) {
      // '동작 줄이기'에서는 다 쌓인 모습 한 장만 그린다.
      for (let i = 0; i < 900; i++) step(1 / 180);
      draw();
      return;
    }
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function stop() {
    playing = false;
    cancelAnimationFrame(frame);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    flutedContext.clearRect(0, 0, fluted.width, fluted.height);
  }

  new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio >= 0.6) play();
    else if (!entry.isIntersecting) stop();
  }, { threshold: [0, 0.6] }).observe(section);

  new ResizeObserver(() => {
    if (!playing || (section.clientWidth === width && section.clientHeight === height)) return;
    stop();
    play();
  }).observe(section);

  window.addEventListener('pointermove', (event) => {
    const box = canvas.getBoundingClientRect();
    pointer.x = event.clientX - box.left;
    pointer.y = event.clientY - box.top;
  }, { passive: true });
  const leave = () => { pointer.x = -1e4; pointer.y = -1e4; };
  document.documentElement.addEventListener('pointerleave', leave);
  window.addEventListener('pointerup', (event) => { if (event.pointerType !== 'mouse') leave(); });
  window.addEventListener('pointercancel', leave);
})();
