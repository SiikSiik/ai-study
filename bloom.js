// ---------- 피었다 지는 꽃 ----------
// 꽃잎을 입체 곡면으로 만들어 조명을 비추고, 그 밝기를 칸마다 적어 glyphs.js에 넘긴다.
// 봉오리 → 활짝 → 시들어 처짐 → 꽃잎이 떨어짐 → 새 봉오리로 끝없이 이어진다.
const BLOOM = {
  seconds: 18,      // 한 번 피었다 지는 시간(초)
  begin: 0.05,      // 섹션에 들어왔을 때의 시점. 0.05는 봉오리
  still: 0.36,      // '동작 줄이기'에서 보여줄 시점. 0.36은 활짝 핀 모습
  // 구간은 한 바퀴를 0 → 1로 본 것이다. 앞 단계가 끝나기 전에 다음 단계가 시작되도록 서로 겹쳐, 멈추는 순간이 없다.
  open: [0, 0.5],      // 피는 구간
  wilt: [0.35, 0.8],   // 시드는 구간
  fall: [0.54, 0.97],  // 꽃잎이 떨어지는 구간
  bud: 0.82,           // 새 봉오리가 돋기 시작하는 때. 마지막 꽃잎이 아직 떨어지는 중이다
};

// 꽃잎의 겹. 바깥에서 안쪽 순서이고, 바깥 꽃잎이 먼저 벌어지고 먼저 시든다.
// base는 활짝 폈을 때 벌어진 각도, curl은 끝이 젖혀지는 정도, cup은 오목한 정도, late는 늦게 움직이는 정도(0 → 1).
const RINGS = [
  { count: 5, turn: 0.35, length: 1.08, half: 0.62, base: 0.48, curl: 0.44, cup: 1.25, late: 0 },
  { count: 4, turn: 0.98, length: 0.9, half: 0.54, base: 0.36, curl: 0.36, cup: 1.45, late: 0.22 },
  { count: 4, turn: 0.35, length: 0.68, half: 0.39, base: 0.26, curl: 0.32, cup: 1.85, late: 0.42 },
  { count: 3, turn: 0.2, length: 0.48, half: 0.29, base: 0.15, curl: 0.28, cup: 2.5, late: 0.6 },
];
const PETALS = RINGS.flatMap((ring) => [...Array(ring.count).keys()].map((i) => ({
  ring,
  angle: ring.turn + (i / ring.count) * Math.PI * 2,
  length: ring.length * (1 + 0.07 * Math.sin(i * 2.4 + ring.turn * 5)),
  late: ring.late + (((i * 3) % ring.count) / ring.count) * 0.4,
})));

function createBloom(cols, rows, width, height) {
  const FINE = 2; // 칸 하나를 가로세로 2번씩 나눠 그려 가장자리를 매끈하게 한다.
  const w = cols * FINE;
  const h = rows * FINE;
  const tones = new Float32Array(w * h);
  const depth = new Float32Array(w * h);
  const light = new Float32Array(cols * rows);

  const narrow = window.innerWidth <= 960;
  const size = narrow ? Math.min(width * 0.55, height * 0.3) : Math.min(width * 0.345, height * 0.43); // 꽃잎 길이(px)
  const centerX = width * (narrow ? 0.52 : 0.525);
  // 활짝 핀 꽃의 위 끝은 centerY보다 size의 1.07배 위에 있다. 화면 위에서 조금만 띄워 줄기를 길게 보인다.
  const centerY = narrow ? height * 0.41 : size * 1.07 + height * 0.035;
  const toX = w / width;
  const toY = h / height;

  const clamp01 = (value) => Math.min(1, Math.max(0, value));
  const ease = (value) => { const t = clamp01(value); return t * t * (3 - 2 * t); };
  // 구간 안에서의 진행 정도. 처음과 끝에서도 속도가 0이 되지 않게 일정한 빠르기를 섞는다.
  const part = (t, [from, to], late = 0) => {
    const x = clamp01((t - from - (to - from) * 0.35 * late) / ((to - from) * 0.65));
    return x * 0.5 + ease(x) * 0.5;
  };
  const mix = (a, b, t) => a + (b - a) * t;

  const NU = 20;
  const NV = 14;
  const grid = new Float32Array((NU + 1) * (NV + 1) * 6); // x, y, z, 밝기, u, v

  // 화면에 가까운 쪽만 남기며 삼각형을 칠한다.
  function triangle(a, b, c, paint) {
    const ax = grid[a]; const ay = grid[a + 1];
    const bx = grid[b]; const by = grid[b + 1];
    const cx = grid[c]; const cy = grid[c + 1];
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-6) return;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx)));
    const x1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy)));
    const y1 = Math.min(h - 1, Math.floor(Math.max(ay, by, cy)));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const p = ((bx - x) * (cy - y) - (cx - x) * (by - y)) / area;
        const q = ((cx - x) * (ay - y) - (ax - x) * (cy - y)) / area;
        const r = 1 - p - q;
        if (p < -0.001 || q < -0.001 || r < -0.001) continue;
        const z = p * grid[a + 2] + q * grid[b + 2] + r * grid[c + 2];
        const i = y * w + x;
        if (z <= depth[i]) continue;
        depth[i] = z;
        tones[i] = paint(
          p * grid[a + 3] + q * grid[b + 3] + r * grid[c + 3],
          p * grid[a + 4] + q * grid[b + 4] + r * grid[c + 4],
          p * grid[a + 5] + q * grid[b + 5] + r * grid[c + 5],
        );
      }
    }
  }

  // at(u, v)가 돌려준 점들을 이어 곡면을 만든다. u는 길이 방향, v는 너비 방향(-1 → 1).
  function surface(at, paint) {
    const stride = (NV + 1) * 6;
    for (let i = 0; i <= NU; i++) {
      for (let j = 0; j <= NV; j++) {
        const o = i * stride + j * 6;
        const u = i / NU;
        const v = (j / NV) * 2 - 1;
        const [x, y, z] = at(u, v);
        grid[o] = x; grid[o + 1] = y; grid[o + 2] = z; grid[o + 4] = u; grid[o + 5] = v;
      }
    }
    for (let i = 0; i <= NU; i++) {
      for (let j = 0; j <= NV; j++) {
        const o = i * stride + j * 6;
        const a = Math.min(NU, i + 1) * stride + j * 6;
        const b = Math.max(0, i - 1) * stride + j * 6;
        const c = i * stride + Math.min(NV, j + 1) * 6;
        const d = i * stride + Math.max(0, j - 1) * 6;
        const ux = grid[a] - grid[b]; const uy = grid[a + 1] - grid[b + 1]; const uz = grid[a + 2] - grid[b + 2];
        const vx = grid[c] - grid[d]; const vy = grid[c + 1] - grid[d + 1]; const vz = grid[c + 2] - grid[d + 2];
        let nx = uy * vz - uz * vy; let ny = uz * vx - ux * vz; let nz = ux * vy - uy * vx;
        const n = (Math.hypot(nx, ny, nz) || 1) * (nz < 0 ? -1 : 1);
        nx /= n; ny /= n; nz /= n;
        grid[o + 3] = Math.max(0, nx * -0.48 + ny * 0.62 + nz * 0.62); // 왼쪽 위 앞에서 오는 빛
      }
    }
    // 모양을 다 정한 뒤 화면 좌표로 옮긴다.
    for (let o = 0; o < grid.length; o += 6) {
      grid[o] = (centerX + grid[o] * size) * toX;
      grid[o + 1] = (centerY - grid[o + 1] * size) * toY;
    }
    for (let i = 0; i < NU; i++) {
      for (let j = 0; j < NV; j++) {
        const o = i * stride + j * 6;
        triangle(o, o + 6, o + stride, paint);
        triangle(o + 6, o + stride + 6, o + stride, paint);
      }
    }
  }

  function disc(x, y, z, radius, tone) {
    const px = (centerX + x * size) * toX;
    const py = (centerY - y * size) * toY;
    const rx = Math.max(0.8, radius * size * toX);
    const ry = Math.max(0.8, radius * size * toY);
    for (let gy = Math.max(0, Math.ceil(py - ry)); gy <= Math.min(h - 1, py + ry); gy++) {
      for (let gx = Math.max(0, Math.ceil(px - rx)); gx <= Math.min(w - 1, px + rx); gx++) {
        const dx = (gx - px) / rx;
        const dy = (gy - py) / ry;
        const inside = 1 - dx * dx - dy * dy;
        const i = gy * w + gx;
        const nz = z + Math.sqrt(Math.max(0, inside)) * radius;
        if (inside < 0 || nz <= depth[i]) continue;
        depth[i] = nz;
        tones[i] = tone * (0.55 + 0.45 * clamp01(0.62 * Math.sqrt(inside) - 0.48 * dx - 0.62 * dy));
      }
    }
  }

  // t: 한 바퀴 안의 시점(0 → 1), seconds: 바람에 흔들리는 데 쓰는 시간
  return function paintBloom(t, seconds) {
    tones.fill(0);
    depth.fill(-1e9);

    const opened = part(t, BLOOM.open);
    const wilted = part(t, BLOOM.wilt);
    const rise = ease((t - 0.78) / 0.22); // 숙였던 줄기가 다시 서는 정도
    const growth = (age) => 1 - (1 - clamp01(age / 0.5)) ** 2.2; // 봉오리는 돋은 뒤 다 필 때까지 쉬지 않고 자란다.
    const droop = wilted * (1 - rise);
    const wind = Math.sin(seconds * 0.7) * 0.03 + Math.sin(seconds * 1.13 + 1) * 0.015;

    // 꽃송이의 기울기. 필수록 앞으로 숙여 안쪽을 보이고, 시들면 더 숙인다.
    const lean = opened * (1 - rise);
    const pitch = 0.22 + lean * 0.64 + droop * 0.22;
    const roll = -0.16 + wind + droop * 0.62;
    const [cp, sp, cr, sr] = [Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
    const headX = wind * 0.9 + droop * 0.2;
    const headY = -droop * 0.16;
    const place = (x, y, z) => {
      const y1 = y * cp - z * sp;
      return [headX + x * cr + y1 * sr, headY - x * sr + y1 * cr, y * sp + z * cp];
    };

    // 줄기와 잎
    const footX = -0.42;
    const footY = -(height - centerY) / size - 0.15;
    const stem = (s) => { // 0은 꽃 밑, 1은 화면 아래
      const bend = Math.sin(s * Math.PI) * 0.2;
      return [mix(headX, footX, s ** 1.3) + bend, mix(headY - 0.02, footY, s)];
    };
    // 줄기: 둥근 기둥. 왼쪽은 빛을 받고 오른쪽은 그늘지며, 세로 결과 꽃 밑의 그림자가 있다.
    const joints = [0.62, 0.76]; // 잎이 나는 자리
    const thick = 0.8 + 0.2 * lean; // 봉오리일 때는 줄기도 가늘다.
    surface((u, v) => {
      const [x, y] = stem(u);
      const [x2, y2] = stem(u + 0.01);
      const length = Math.hypot(x2 - x, y2 - y);
      const swell = joints.reduce((sum, at) => sum + Math.exp(-(((u - at) / 0.022) ** 2)), 0);
      const radius = (0.033 + u * 0.012) * thick * (1 + 0.3 * swell);
      const side = Math.sin((v * Math.PI) / 2) * radius;
      return [
        x - ((y2 - y) / length) * side,
        y + ((x2 - x) / length) * side,
        -0.5 + u * 0.3 + Math.cos((v * Math.PI) / 2) * radius,
      ];
    }, (shade, u, v) => {
      const groove = 0.78 + 0.22 * Math.cos(v * 10 + Math.sin(u * 14) * 0.6);
      const joint = joints.reduce((sum, at) => sum + Math.exp(-(((u - at - 0.03) / 0.014) ** 2)), 0);
      const under = 0.5 + 0.5 * clamp01((u - 0.2) / 0.14); // 꽃이 드리우는 그림자
      return Math.max(0.08, (0.06 + 1.25 * shade ** 1.9) * groove * under * (1 - 0.6 * joint));
    });

    // 잎: 가운데 잎맥을 따라 접히고, 곁맥 사이가 볼록하게 부푼다.
    for (const [at, side, length, turn] of [[joints[0], 1, 0.84, 0.75], [joints[1], -1, 0.78, 0.65]]) {
      const [sx, sy] = stem(at);
      surface((u, v) => {
        const angle = turn + u * 0.8 + wind * 2; // 위로 뻗다가 끝이 처진다.
        const wave = 1 + 0.05 * Math.sin(u * 26 + v * 2);
        const half = 0.2 * Math.sin(Math.PI * u ** 0.75) ** 0.9 * wave + 0.006;
        const reach = u * length;
        const ripple = 0.022 * Math.sin(u * 13 + v * 2.5) * Math.abs(v);
        return [
          sx + side * (Math.sin(angle) * reach + Math.cos(angle) * v * half * 0.7),
          sy + Math.cos(angle) * reach - Math.sin(angle) * v * half + ripple,
          0.1 + Math.abs(v) * half * 0.75 - v * v * half * 0.35 + ripple * 2,
        ];
      }, (shade, u, v) => {
        const far = Math.abs(v);
        const rib = 0.075 * (1 - u * 0.6); // 가운데 잎맥은 끝으로 갈수록 가늘다.
        if (far < rib) return 0.8;
        if (far < rib * 2.3) return 0.09;
        const row = (((u * 6.5 - far * 1.5) % 1) + 1) % 1; // 곁맥 사이의 위치(0 → 1)
        const puff = row < 0.17 ? 0.1 : 0.45 + 0.65 * Math.sin(Math.PI * ((row - 0.17) / 0.83)) ** 0.8 * (1.15 - row * 0.5);
        const root = 0.35 + 0.65 * clamp01(u * 3);
        const edge = far > 0.92 ? 0.3 : 0;
        return Math.max(0.075, (0.14 + 1.05 * shade ** 1.4) * puff * root * (1 - 0.25 * far) + edge);
      });
    }

    // 꽃잎. 떨어진 꽃잎과 새 봉오리의 꽃잎이 잠시 함께 있다.
    for (const petal of PETALS) {
      for (const fresh of [false, true]) {
        if (fresh && t < BLOOM.bud) continue;
        const { ring } = petal;
        const open = fresh ? 0 : 0.88 * part(t, BLOOM.open, petal.late) + 0.12 * clamp01(t / 0.6); // 다 핀 뒤에도 조금씩 더 벌어진다.
        const wilt = fresh ? 0 : part(t, BLOOM.wilt, petal.late);
        const fall = fresh ? 0 : clamp01((t - mix(BLOOM.fall[0], BLOOM.fall[1] - 0.2, petal.late)) / 0.2);
        const grown = fresh ? growth(t - BLOOM.bud) : t < 0.5 ? growth(t + 1 - BLOOM.bud) : 1;
        const fade = 1 - ease((fall - 0.55) / 0.45);
        if (fade <= 0 || grown <= 0.02) continue;

        const breath = Math.sin(seconds * 0.9 + petal.angle * 2) * 0.03 * open;
        // 시들 때는 벌어지지 않고 가장자리가 말리며 쪼그라든다. 떨어지는 순간에만 바깥으로 젖혀진다.
        const base = mix(0.5, ring.base, open) + wilt * 0.06 + fall * 0.28 + breath;
        const curl = mix(-0.95, ring.curl, open) + wilt * 0.22 + fall * 0.28;
        const cup = mix(2.5, ring.cup, open) + wilt * 1.1;
        const half = ring.half * grown * mix(0.8, 1, open) * (1 - 0.3 * wilt);
        const length = petal.length * grown * mix(0.86, 1, open) * (1 - 0.14 * wilt);
        const [ca, sa] = [Math.cos(petal.angle), Math.sin(petal.angle)];
        const dropY = -(fall ** 1.7) * 2.3;
        const dropX = Math.sin(fall * 5 + petal.angle * 3) * 0.3 * fall + fall * 0.2 * ca;

        // 가운데 줄은 각도가 조금씩 휘는 곡선이라, 잘게 나눠 미리 더해 둔다.
        const spine = [[0.05, 0]];
        for (let i = 1; i <= NU; i++) {
          const bend = base + curl * ((i - 0.5) / NU) ** 1.3;
          const [r, y] = spine[i - 1];
          spine.push([r + (Math.sin(bend) * length) / NU, y + (Math.cos(bend) * length) / NU]);
        }

        const root = ring.late === 0 ? 0.42 : 0.12; // 꽃잎 밑동의 밝기. 바깥 겹은 겉면이 보이므로 밝게 둔다.
        surface((u, v) => {
          const [r, y] = spine[Math.round(u * NU)];
          const bend = base + curl * u ** 1.3;
          const notch = 1 + 0.02 * Math.sin(v * 5 + petal.angle * 5) * u;
          const wide = half * Math.max(0.14, u ** 0.75 * Math.sqrt(1 - u ** 6 * 0.93) * 1.12) * notch;
          const k = (v * wide * cup);
          const lift = (1 - Math.cos(k)) / cup
            + 0.035 * Math.sin(v * 6 + petal.angle * 3 + seconds * 0.5) * u * u * (0.5 + open + 1.6 * wilt);
          const side = Math.sin(k) / cup;
          const radial = r - Math.cos(bend) * lift;
          const point = place(radial * ca - side * sa, y + Math.sin(bend) * lift, radial * sa + side * ca);
          return [point[0] + dropX, point[1] + dropY, point[2]];
        }, (shade, u, v) => {
          const edge = Math.max(Math.abs(v) ** 16, u ** 22);
          const vein = 0.5 + 0.5 * Math.cos(v * 24);
          const tone = (0.15 + 1.15 * shade ** 1.9) * (root + (1 - root) * Math.min(1, u * 1.12) ** 1.5) * (1 - 0.3 * vein * (1 - u * 0.5));
          return Math.max(0.075, (tone + edge * 0.55) * (1 - 0.12 * wilt)) * fade;
        });
      }
    }

    // 꽃술과 씨방. 꽃잎이 진 뒤에도 잠시 남는다.
    const core = clamp01(opened * 1.4 - 0.4) * (1 - ease((t - 0.82) / 0.14));
    if (core > 0.02) {
      const [x, y, z] = place(0, 0.12, 0);
      disc(x, y, z, 0.1 * core, 0.95);
      for (let i = 0; i < 26; i++) {
        const angle = i * 2.4;
        const spread = (0.14 + 0.13 * Math.sqrt(i / 26)) * core;
        const tall = (0.3 - 0.06 * (i % 3)) * core * (1 - 0.35 * wilted);
        for (let s = 0.3; s < 1; s += 0.12) {
          const [a, b, c] = place(Math.cos(angle) * spread * s, tall * s, Math.sin(angle) * spread * s);
          disc(a, b, c, 0.006, 0.45);
        }
        const [a, b, c] = place(Math.cos(angle) * spread, tall, Math.sin(angle) * spread);
        disc(a, b, c, 0.021 * core, 1.1);
      }
    }

    // 앞 꽃잎 바로 뒤에 그림자를 넣어 겹친 꽃잎을 구분한 다음, 칸마다 평균 낸다.
    light.fill(0);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (!tones[i]) continue;
        let front = depth[i];
        if (x > 4) front = Math.max(front, depth[i - 5]);
        if (x < w - 5) front = Math.max(front, depth[i + 5]);
        if (y > 3) front = Math.max(front, depth[i - 4 * w]);
        if (y < h - 4) front = Math.max(front, depth[i + 4 * w]);
        const shadow = clamp01((front - depth[i] - 0.03) / 0.09);
        light[(y >> 1) * cols + (x >> 1)] += (tones[i] * (1 - 0.95 * shadow)) / (FINE * FINE);
      }
    }
    return light;
  };
}
