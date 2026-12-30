// 마지막 화면 '창백한 푸른 점': 어두운 우주, 비스듬한 햇빛 줄기 하나, 그 안에서 빛나는 푸른 점.
// 별들은 3차원 공간에 흩어져 있고, 점을 지나는 살짝 기운 축을 중심으로 천천히 돈다. 가까운 별은 크고
// 빠르게, 먼 별은 작고 옅게 반대로 흘러 깊이가 느껴진다. 점의 빛무리는 숨 쉬듯 부풀었다 가라앉는다.
// 마우스를 움직이면 보는 각도가 조금 바뀐다. 사진을 쓰지 않고 전부 canvas에 그린다.
(() => {
  const section = document.querySelector('.pale');
  if (!section) return;

  const STARS = 2400;   // 화면 밖과 뒤쪽을 돌아 들어올 별까지 더한 수
  const SPIN = 0.045;   // 도는 빠르기(라디안/초)
  const TILT = 0.32;    // 회전축이 앞으로 기운 각도
  const BREATH = 5;     // 점의 빛이 한 번 부풀었다 가라앉는 시간(초)
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const canvas = document.createElement('canvas');
  canvas.className = 'pale__sky';
  canvas.setAttribute('aria-hidden', 'true');
  section.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const beams = document.createElement('canvas');

  let width = 0, height = 0, ratio = 1, stars = [], dot = { x: 0, y: 0 }, span = 1;
  let frame = 0, last = 0, clock = 0;
  const pointer = { x: 0, y: 0, inside: false };
  const eased = { x: 0, y: 0 };

  // 흐릿한 별 하나를 미리 그려 두고 찍는다. 별마다 blur 필터를 걸면 느리다.
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 32;
  {
    const pen = sprite.getContext('2d');
    const soft = pen.createRadialGradient(16, 16, 0, 16, 16, 16);
    soft.addColorStop(0, 'rgba(235, 242, 255, 1)');
    soft.addColorStop(0.18, 'rgba(225, 235, 255, 0.75)');
    soft.addColorStop(0.45, 'rgba(190, 212, 255, 0.2)');
    soft.addColorStop(1, 'rgba(190, 212, 255, 0)');
    pen.fillStyle = soft;
    pen.fillRect(0, 0, 32, 32);
  }

  // 햇빛 줄기와 고운 알갱이는 크기가 바뀔 때만 한 번 그려 둔다.
  function paintBeams() {
    beams.width = canvas.width;
    beams.height = canvas.height;
    const pen = beams.getContext('2d');
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.fillStyle = '#05060b';
    pen.fillRect(0, 0, width, height);
    pen.globalCompositeOperation = 'lighter';

    const reach = Math.hypot(width, height);
    // 햇빛 줄기는 푸른 점을 지나는 하나만 둔다. 두께는 화면 너비 대비.
    pen.save();
    pen.translate(dot.x, dot.y);
    pen.rotate(0.36);
    const half = (0.17 * width) / 2;
    const fill = pen.createLinearGradient(-half, 0, half, 0);
    fill.addColorStop(0, 'rgba(158, 191, 237, 0)');
    fill.addColorStop(0.5, 'rgba(158, 191, 237, 0.2)');
    fill.addColorStop(1, 'rgba(158, 191, 237, 0)');
    pen.fillStyle = fill;
    pen.fillRect(-half, -reach, half * 2, reach * 2);
    pen.restore();

    pen.globalCompositeOperation = 'source-over';
    for (let i = (width * height) / 260; i > 0; i--) {
      pen.fillStyle = `rgba(255, 255, 255, ${Math.random() * 0.07})`;
      pen.fillRect(Math.random() * width, Math.random() * height, 1, 1);
    }
  }

  function resize() {
    width = section.clientWidth;
    height = section.clientHeight;
    if (!width || !height) return;
    ratio = Math.min(matchMedia('(max-width: 960px)').matches ? 1.5 : 2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    dot = { x: width * (width < 960 ? 0.6 : 0.64), y: height * (width < 960 ? 0.8 : 0.52) }; // 좁은 화면은 문구 아래에 둔다.
    // 점을 세로축으로 하는 원기둥 안에 고르게 뿌린다. 어느 각도로 돌아도 화면이 비지 않는 크기다.
    span = Math.max(dot.x, width - dot.x) * 1.5;
    stars = Array.from({ length: width < 960 ? STARS / 2 : STARS }, () => {
      const around = Math.random() * Math.PI * 2;
      const out = Math.sqrt(Math.random()) * span;
      return {
        x: Math.cos(around) * out,
        y: (Math.random() - 0.5) * height * 2.4,
        z: Math.sin(around) * out,
        light: Math.random() ** 2,
        phase: Math.random() * Math.PI * 2,
      };
    });
    paintBeams();
    draw();
  }

  function glow(x, y, radius, color, alpha) {
    const fill = ctx.createRadialGradient(x, y, 0, x, y, radius);
    // 가우스 곡선처럼 서서히 사라지게 해서 빛무리의 가장자리가 보이지 않게 한다.
    for (const [at, share] of [[0, 1], [0.12, 0.76], [0.25, 0.48], [0.4, 0.25], [0.55, 0.12], [0.7, 0.05], [0.85, 0.015], [1, 0]]) {
      fill.addColorStop(at, `rgba(${color}, ${alpha * share})`);
    }
    ctx.fillStyle = fill;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function draw() {
    if (!width) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.drawImage(beams, 0, 0, width, height);

    const yaw = clock * SPIN + eased.x * 0.35;
    const pitch = TILT + eased.y * 0.25;
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch), sinP = Math.sin(pitch);
    const eye = span * 1.7; // 눈에서 푸른 점까지의 거리

    for (const star of stars) {
      const x = star.x * cosY + star.z * sinY;
      const deep = star.z * cosY - star.x * sinY;
      const y = star.y * cosP - deep * sinP;
      const z = star.y * sinP + deep * cosP;
      if (eye + z < eye * 0.3) continue; // 눈앞을 지나치는 별은 그리지 않는다.

      const scale = eye / (eye + z);
      const sx = dot.x + x * scale, sy = dot.y + y * scale;
      if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;

      const twinkle = still ? 1 : 0.75 + 0.25 * Math.sin(clock * 1.4 + star.phase);
      const side = (0.7 + star.light * 1.5) * scale;
      const size = side * 5.5;
      ctx.globalAlpha = Math.min(1, (0.18 + star.light * 0.7) * scale * 1.2) * twinkle;
      ctx.drawImage(sprite, sx - size / 2, sy - size / 2, size, size);
    }

    const unit = Math.max(0.55, Math.min(width / 1920, height / 1080));
    const radius = 4 * unit;
    // 숨쉬기: 0(내쉼)과 1(들이쉼) 사이를 부드럽게 오간다. 빛무리의 크기와 진하기가 함께 변한다.
    const breath = still ? 0.5 : 0.5 - 0.5 * Math.cos((clock * Math.PI * 2) / BREATH);
    const { x, y } = dot; // 회전의 중심이라 제자리에 둔다.

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    glow(x, y, (radius * 2 + 66 * unit) * (0.75 + 0.55 * breath), '90, 170, 255', 0.35 + 0.45 * breath);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#cfe8ff';
    ctx.beginPath();
    ctx.arc(x, y, radius * (0.9 + 0.2 * breath), 0, Math.PI * 2);
    ctx.fill();
  }

  function tick(now) {
    // 화면에 고정돼 있어 늘 겹쳐 있으므로, 숨겨 둔 동안에는 그리지 않는다.
    if (section.style.visibility === 'hidden') {
      last = now;
      frame = requestAnimationFrame(tick);
      return;
    }
    const delta = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += still ? 0 : delta;
    const follow = 1 - Math.exp(-delta * 6);
    const aimX = pointer.inside ? pointer.x / width - 0.5 : 0;
    const aimY = pointer.inside ? pointer.y / height - 0.5 : 0;
    eased.x += (aimX - eased.x) * follow;
    eased.y += (aimY - eased.y) * follow;
    draw();
    frame = requestAnimationFrame(tick);
  }

  const track = (event) => {
    const box = section.getBoundingClientRect();
    pointer.x = event.clientX - box.left;
    pointer.y = event.clientY - box.top;
    pointer.inside = true;
  };
  section.addEventListener('pointermove', track);
  section.addEventListener('pointerdown', track);
  section.addEventListener('pointerleave', () => { pointer.inside = false; });

  new ResizeObserver(resize).observe(section);
  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    frame = 0;
    if (!entry.isIntersecting) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }).observe(section);
})();
