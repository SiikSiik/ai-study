// ---------- 지금 우리가 쓰는 Ai: 도는 원 → 종류별 목록 ----------
// 처음에는 로고가 화면보다 큰 원을 따라 돌고, 조금 더 스크롤하면 종류별로 왼쪽에 줄을 맞춘다.
// 위로 되돌리면 다시 원이 된다. 원과 목록의 크기는 여기서, 글자 모양은 style.css에서 정한다.
// 매 장면 자바스크립트로 옮기면 로고가 떨려서, 움직임은 모두 브라우저의 애니메이션에 맡긴다.
(() => {
  const TURN_SECONDS = 100;  // 원이 한 바퀴 도는 시간(넓은 화면)
  const TURN_SECONDS_MOBILE = 40; // 좁은 화면은 더 빠르게 돈다
  const SORT_SECONDS = 1.4;  // 원과 목록이 바뀌는 시간
  const SORT_AT = 0.3;       // 이 섹션을 화면 높이의 이만큼 더 내리면 정렬한다
  const EDGE = 0.09;         // 로고 그림 둘레의 여백. 왼쪽 선을 글자에 맞출 때 뺀다

  const section = document.querySelector('.tools');
  const stage = section.querySelector('.tools__stage');
  const titles = [...section.querySelectorAll('.tools__group')];
  const logos = [...section.querySelectorAll('.tools__ring li')].map((element, index) => ({
    element,
    index,
    group: element.dataset.group,
  }));
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  // 처음 들어왔을 때 앞의 세 로고(Claude, ChatGPT, Gemini)가 원의 꼭대기에 온다.
  const START = -360 / logos.length;

  let layout;
  let sorted = false;
  let angle = START; // 도는 것을 멈췄거나 다시 시작할 때의 각도
  let visible = false;
  let change = 0;    // 전환 중에 방향이 바뀌면 앞의 전환은 잊는다

  function measure() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    const mobile = width <= 960;
    const u = Math.max(0.5, Math.min(width / 1920, height / 1080));
    const top = Math.max(-60 * u, height / 2 - 540 * u);
    // 좁은 화면도 로고를 크게 두고, 화면보다 큰 원의 윗부분만 보여 준다.
    const big = Math.min(160, width * 0.4);
    const ring = mobile
      ? { radius: big * 4.2, size: big, x: width / 2, y: height * 0.55 + big * 4.2 }
      : { radius: 980 * u, size: 230 * u, x: width / 2, y: top + 1310 * u };
    const list = mobile
      ? { left: 24, top: Math.max(140, height * 0.22), size: 44, gap: 12, title: 26, between: 16 }
      : { left: width / 2 - 836 * u, top: top + 250 * u, size: 100 * u, gap: 36 * u, title: 44 * u, between: 28 * u };

    // 목록: 묶음 제목 아래에 로고를 왼쪽부터 놓고, 너비가 모자라면 다음 줄로 넘긴다.
    const perLine = Math.max(1, Math.floor((width - list.left * 2 + list.gap) / (list.size + list.gap)));
    let y = list.top;
    for (const title of titles) {
      title.style.transform = `translate(${list.left}px, ${y}px)`;
      y += list.title;
      const members = logos.filter((logo) => logo.group === title.dataset.group);
      members.forEach((logo, i) => {
        logo.x = list.left - list.size * EDGE + (i % perLine) * (list.size + list.gap) + list.size / 2;
        logo.y = y + Math.floor(i / perLine) * (list.size + list.gap) + list.size / 2;
      });
      y += Math.ceil(members.length / perLine) * (list.size + list.gap) + list.between;
    }

    stage.style.setProperty('--logo', `${ring.size}px`);
    layout = { ring, list, turn: (mobile ? TURN_SECONDS_MOBILE : TURN_SECONDS) * 1000 };
  }

  // 원 위의 자리. 중심으로 옮겨 돌리고 반지름만큼 밀어낸 뒤, 거꾸로 돌려 바로 세운다.
  function onRing(logo, turn) {
    const { ring } = layout;
    const at = (logo.index / logos.length) * 360 + turn;
    return `translate(${ring.x - ring.size / 2}px, ${ring.y - ring.size / 2}px) rotate(${at}deg) `
      + `translate(0px, ${-ring.radius}px) rotate(${-at}deg)`;
  }

  function onList(logo) {
    const { ring, list } = layout;
    return `translate(${logo.x - ring.size / 2}px, ${logo.y - ring.size / 2}px) scale(${list.size / ring.size})`;
  }

  // ---------- 설명 팝업 ----------
  // 정렬된 상태에서 설명(data-about)이 있는 로고에 마우스를 올리거나, 누르거나, 키보드로 옮겨 가면 뜬다.
  const tip = document.createElement('div');
  tip.className = 'tools__tip';
  tip.id = 'tools-tip';
  tip.setAttribute('role', 'tooltip');
  const tipName = document.createElement('strong');
  tipName.lang = 'en';
  const tipMaker = document.createElement('span');
  tipMaker.lang = 'en';
  const tipText = document.createElement('p');
  tip.append(tipName, tipMaker, tipText);
  stage.append(tip);
  let shown = null;

  function show(logo) {
    if (!sorted) return;
    shown = logo;
    tipName.textContent = logo.element.querySelector('img').alt;
    tipMaker.textContent = logo.element.dataset.maker;
    tipText.textContent = logo.element.dataset.about;
    // 로고 아래에 왼쪽 선을 맞춰 놓고, 화면을 벗어나면 안쪽으로 당기거나 위로 올린다.
    const { list } = layout;
    const half = list.size / 2;
    const gap = list.gap / 2;
    const left = Math.min(logo.x - half + list.size * EDGE, stage.clientWidth - tip.offsetWidth - 16);
    let top = logo.y + half + gap;
    if (top + tip.offsetHeight > stage.clientHeight - 16) top = logo.y - half - gap - tip.offsetHeight;
    tip.style.left = `${Math.max(16, left)}px`;
    tip.style.top = `${top}px`;
    tip.classList.add('is-shown');
  }

  function hide() {
    shown = null;
    tip.classList.remove('is-shown');
  }

  for (const logo of logos) {
    const { element } = logo;
    if (!element.dataset.about) continue;
    element.tabIndex = 0;
    element.setAttribute('aria-describedby', tip.id);
    element.addEventListener('pointerenter', (event) => event.pointerType === 'mouse' && show(logo));
    element.addEventListener('pointerleave', (event) => event.pointerType === 'mouse' && hide());
    element.addEventListener('focus', () => show(logo));
    element.addEventListener('blur', hide);
    element.addEventListener('click', () => show(logo)); // 손가락으로 누를 때. 바깥을 누르면 닫힌다.
  }
  document.addEventListener('pointerdown', (event) => {
    if (shown && !shown.element.contains(event.target)) hide();
  });
  document.addEventListener('keydown', (event) => event.key === 'Escape' && hide());

  const clear = (logo) => logo.element.getAnimations().forEach((animation) => animation.cancel());

  function spin() {
    for (const logo of logos) {
      clear(logo);
      logo.element.style.transform = onRing(logo, angle);
      logo.spinning = still.matches || !visible ? null : logo.element.animate(
        [{ transform: onRing(logo, angle) }, { transform: onRing(logo, angle + 360) }],
        { duration: layout.turn, iterations: Infinity },
      );
    }
  }

  // 전환 없이 지금 상태대로 놓는다.
  function settle() {
    change += 1;
    hide();
    if (!sorted) {
      spin();
      return;
    }
    for (const logo of logos) {
      clear(logo);
      logo.spinning = null;
      logo.element.style.transform = onList(logo);
    }
  }

  function turnTo(next) {
    // 돌고 있었다면 지금 각도를 적어 둔다. 되돌아올 때 그 자리에서 이어 돈다.
    const running = logos[0].spinning;
    if (running) angle = (angle + ((running.currentTime ?? 0) / layout.turn) * 360) % 360;
    sorted = next;
    hide();
    stage.classList.toggle('is-sorted', sorted);
    if (still.matches) {
      settle();
      return;
    }

    const token = ++change;
    const moves = logos.map((logo) => {
      const from = getComputedStyle(logo.element).transform;
      const to = sorted ? onList(logo) : onRing(logo, angle);
      clear(logo);
      logo.spinning = null;
      logo.element.style.transform = to;
      return logo.element.animate(
        [{ transform: from }, { transform: to }],
        { duration: SORT_SECONDS * 1000, easing: 'ease-in-out' },
      ).finished;
    });
    if (!sorted) Promise.all(moves).then(() => token === change && spin(), () => {});
  }

  function check() {
    if (!visible) return;
    const next = -section.getBoundingClientRect().top > stage.clientHeight * SORT_AT;
    if (next !== sorted) turnTo(next);
  }

  new ResizeObserver(() => {
    measure();
    settle();
  }).observe(stage);

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) angle = START;
    if (!layout) measure();
    settle();
    check();
  }).observe(section);

  window.addEventListener('scroll', check, { passive: true });
  still.addEventListener('change', settle);
})();
