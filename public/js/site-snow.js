(() => {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas");
  const seasonalCardTheme = document.body.dataset.seasonalCardSnow;
  const canvasParent = (seasonalCardTheme && document.querySelector("body > main")) || document.body;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  canvas.className = "site-snow";
  canvas.setAttribute("aria-hidden", "true");

  const ledges = Array.from(document.querySelectorAll("[data-snow-ledge]"), element => ({
    element, bounds: null, settled: [],
  }));
  const flakes = [];
  const limitPerLedge = 12;
  let width = 0;
  let height = 0;
  let frame = 0;
  let previousTime = 0;
  let elapsed = 0;
  let needsResize = true;
  let needsMeasure = true;
  let sprites = [];

  const random = (start, end) => start + Math.random() * (end - start);

  function createFlake(flake, y) {
    const depth = Math.random();
    Object.assign(flake, {
      x: random(0, width),
      y,
      size: seasonalCardTheme ? 2.1 + depth * 3.2 : 2.8 + depth * 4,
      speed: seasonalCardTheme ? 20 + depth * 38 : 20 + depth * 30,
      sway: random(4, 12),
      frequency: random(.7, 1.3),
      phase: random(0, Math.PI * 2),
      opacity: .38 + depth * .36,
      crystal: !seasonalCardTheme && depth > .78,
      canSettle: !seasonalCardTheme && Math.random() < .52,
    });
    return flake;
  }

  function makeSprite(dark, crystal) {
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 24;
    const brush = sprite.getContext("2d");
    brush.translate(12, 12);

    if (crystal) {
      brush.lineCap = "round";
      for (let arm = 0; arm < 3; arm++) {
        brush.rotate(Math.PI / 3);
        brush.beginPath();
        brush.moveTo(-8, 0);
        brush.lineTo(8, 0);
        brush.lineWidth = 3.6;
        brush.strokeStyle = dark ? "#94bacb" : "#7a9abd";
        brush.stroke();
        brush.lineWidth = 1.7;
        brush.strokeStyle = "#f7fbff";
        brush.stroke();
      }
      return sprite;
    }

    const gradient = brush.createRadialGradient(0, 0, 1, 0, 0, 12);
    gradient.addColorStop(0, dark ? "#fbfdff" : "#9fb9d1");
    gradient.addColorStop(.32, dark ? "#f2f8ff" : "#a6bfd7");
    gradient.addColorStop(.52, dark ? "#d6eaff" : "#baccdf");
    gradient.addColorStop(1, dark ? "#a0c7ff00" : "#7699be00");
    brush.fillStyle = gradient;
    brush.fillRect(-12, -12, 24, 24);
    return sprite;
  }

  function refreshPalette() {
    if (!canvas.isConnected) return;
    const dark = Boolean(seasonalCardTheme) || document.documentElement.dataset.siteAppearance === "dark";
    sprites = [makeSprite(dark, false), makeSprite(dark, true)];
  }

  function sizeCanvas() {
    const oldWidth = width;
    const oldHeight = height;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const scale = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (oldWidth && oldHeight) {
      for (const flake of flakes) {
        flake.x *= width / oldWidth;
        flake.y *= height / oldHeight;
      }
    }

    const count = seasonalCardTheme ? Math.round(Math.min(110, 45 + width * height / 22500))
      : Math.round(Math.min(78, 22 + width * height / 23500) * 0.7);
    flakes.length = Math.min(count, flakes.length);
    while (flakes.length < count) flakes.push(createFlake({}, random(0, height)));
    needsResize = false;
    needsMeasure = true;
  }

  function measureLedges() {
    for (const ledge of ledges) {
      const rect = ledge.element.getBoundingClientRect();
      const gap = Math.min(18, rect.width * .15);
      ledge.bounds = rect.height && rect.top > 2 && rect.top < height
        ? { start: rect.left + gap, end: rect.right - gap, y: rect.top }
        : null;
    }
    needsMeasure = false;
  }

  function settle(flake, lastY) {
    if (!flake.canSettle) return false;
    for (const ledge of ledges) {
      const edge = ledge.bounds;
      if (!edge || ledge.settled.length >= limitPerLedge || lastY >= edge.y || flake.y < edge.y
          || flake.x < edge.start || flake.x > edge.end) continue;

      ledge.settled.push({
        position: (flake.x - edge.start) / (edge.end - edge.start),
        size: flake.size,
        opacity: flake.opacity,
        crystal: flake.crystal,
        start: elapsed,
        duration: random(5, 10),
      });
      return true;
    }
    return false;
  }

  function drawFlake(flake, x, y, opacity) {
    const sprite = sprites[flake.crystal ? 1 : 0];
    ctx.globalAlpha = opacity;
    ctx.drawImage(sprite, x - flake.size / 2, y - flake.size / 2, flake.size, flake.size);
  }

  function draw(time) {
    if (needsResize) sizeCanvas();
    if (needsMeasure) measureLedges();
    const dt = previousTime ? Math.min((time - previousTime) / 1000, .05) : 0;
    previousTime = time;
    elapsed += dt;
    const breeze = 5 + Math.sin(elapsed * .65) * 7;

    ctx.clearRect(0, 0, width, height);
    for (const flake of flakes) {
      const lastY = flake.y;
      flake.y += flake.speed * dt;
      flake.x += (breeze + Math.sin(elapsed * flake.frequency + flake.phase) * flake.sway) * dt;
      if (flake.x < -8) flake.x = width + 8;
      else if (flake.x > width + 8) flake.x = -8;

      if (flake.y > height + 8 || settle(flake, lastY)) createFlake(flake, random(-80, -6));
      if (flake.y > -flake.size) drawFlake(flake, flake.x, flake.y, flake.opacity);
    }

    for (const ledge of ledges) {
      for (let index = ledge.settled.length - 1; index >= 0; index--) {
        const flake = ledge.settled[index];
        const age = elapsed - flake.start;
        if (age >= flake.duration) {
          ledge.settled.splice(index, 1);
        } else if (ledge.bounds) {
          const { start, end, y } = ledge.bounds;
          const opacity = Math.min(age * 5, 1, (flake.duration - age) / 2.6) * flake.opacity;
          drawFlake(flake, start + (end - start) * flake.position, y - flake.size * .29, opacity);
        }
      }
    }
    frame = window.requestAnimationFrame(draw);
  }

  function syncAnimation() {
    const seasonalPreviewChanged = seasonalCardTheme && document.body.dataset.cardTheme !== seasonalCardTheme;
    if (motion.matches || document.hidden || seasonalPreviewChanged) {
      window.cancelAnimationFrame(frame);
      frame = 0;
      previousTime = 0;
      if (motion.matches || seasonalPreviewChanged) canvas.remove();
      return;
    }

    if (!canvas.isConnected) {
      canvasParent.append(canvas);
      needsResize = true;
      refreshPalette();
    }
    if (!frame) frame = window.requestAnimationFrame(draw);
  }

  const markLedges = () => { needsMeasure = true; };
  const observer = new ResizeObserver(markLedges);
  observer.observe(document.body);
  for (const { element } of ledges) observer.observe(element);

  window.addEventListener("resize", () => { needsResize = true; }, { passive: true });
  window.addEventListener("scroll", markLedges, { passive: true });
  document.addEventListener("transitionend", markLedges);
  document.addEventListener("visibilitychange", syncAnimation);
  window.addEventListener("unqx:appearancechange", refreshPalette);
  motion.addEventListener("change", syncAnimation);
  if (seasonalCardTheme) {
    new MutationObserver(syncAnimation).observe(document.body, { attributes: true, attributeFilter: ["data-card-theme"] });
  }
  syncAnimation();
})();
