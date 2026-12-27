(() => {
  "use strict";
  function mount(root, mention, { editorPreview, previous } = {}) {
    const owner = root.querySelector(".unq-ref-avatar-wrap");
    if (!owner || !/^[A-Za-z0-9_-]+$/.test(mention.slug || "")) return;
    const stage = document.createElement("div");
    stage.className = "unq-orbit";
    stage.innerHTML =
      '<canvas aria-hidden="true"></canvas><canvas aria-hidden="true"></canvas><a class="unq-orbit-ball" draggable="false"><span class="unq-orbit-glass"><img alt="" draggable="false"></span><span class="unq-orbit-tag"><span dir="auto"></span></span></a><button type="button" class="unq-orbit-pause"></button>';
    const [back, front] = Array.from(stage.querySelectorAll("canvas"), (el) => el.getContext("2d"));
    if (!back || !front) return;
    const shade = document.createElement("span");
    shade.className = "unq-orbit-shade";
    owner.replaceWith(stage);
    stage.append(owner);
    owner.append(shade);
    const pause = stage.querySelector("button"),
      ball = stage.querySelector("a"),
      tag = stage.querySelector(".unq-orbit-tag");
    const glass = ball.querySelector(".unq-orbit-glass");
    const image = glass.querySelector("img");
    const label = mention.label?.trim() || mention.name || mention.slug;
    tag.firstElementChild.textContent = label;
    if (!editorPreview) ball.href = "/" + encodeURIComponent(mention.slug);
    ball.setAttribute("aria-label", label + " — открыть визитку " + (mention.name || mention.slug));
    image.addEventListener(
      "error",
      () => {
        image.src = "/brand/default-avatar.svg";
      },
      { once: true },
    );
    image.src = mention.avatarUrl || "/brand/default-avatar.svg";
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let paused = previous?.paused ?? motion.matches;
    const pi = Math.PI,
      TAU = 2 * pi,
      clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    let W,
      H,
      cx,
      cy,
      R,
      r,
      ballSize,
      tagW,
      mainSize,
      stars = [],
      angle = previous?.angle ?? -0.17,
      velocity = 1,
      time = 0,
      last = 0,
      grab = null,
      dx = 0,
      dy = 0,
      vx = 0,
      vy = 0,
      lift = 0,
      hot = false,
      ripple = 2,
      pos,
      release = 1;
    function measure() {
      W = stage.clientWidth;
      H = stage.clientHeight;
      if (!W || !H) return;
      cx = W * 0.5;
      cy = H * 0.455;
      R = Math.max(1, Math.min(W * 0.36, cx - 32));
      r = Math.min(R * 0.43 + 11, 54);
      ballSize = ball.offsetWidth;
      mainSize = owner.offsetWidth;
      tagW = tag.offsetWidth;
      const s = Math.min(devicePixelRatio || 1, 2);
      for (const c of [back, front]) {
        c.canvas.width = Math.round(W * s);
        c.canvas.height = Math.round((H + 70) * s);
        c.setTransform(s, 0, 0, s, 0, 0);
      }
      let n = 48297;
      const random = () => (n = (n * 16807) % 2147483647) / 2147483647;
      stars = Array.from({ length: Math.round(W * 0.51) }, (_, i) => [
        W * random(),
        (H + 42) * random() - 54,
        0.24 + random() ** 4 * 0.87,
        random() * TAU,
        i % 17 === 0,
      ]);
    }
    const incl = -0.21,
      co = Math.cos(incl),
      si = Math.sin(incl);
    function orbit(t) {
      const a = Math.cos(t) * R,
        b = Math.sin(t) * r;
      return { x: a * co - b * si, y: a * si + b * co + 21, z: Math.sin(t) };
    }
    function star(c, x, y, s, alpha) {
      c.globalAlpha = Math.min(alpha, 1);
      c.fillStyle = "#caedff";
      c.beginPath();
      c.moveTo(x - s, y);
      c.quadraticCurveTo(x, y, x, y - s * 1.4);
      c.quadraticCurveTo(x, y, x + s, y);
      c.quadraticCurveTo(x, y, x, y + s * 1.4);
      c.quadraticCurveTo(x, y, x - s, y);
      c.fill();
    }
    function dot(c, x, y, size, color, alpha) {
      c.fillStyle = color;
      c.globalAlpha = alpha;
      c.beginPath();
      c.arc(x, y, size, 0, TAU);
      c.fill();
    }
    function drawScene(base, x, y) {
      for (const c of [back, front]) {
        c.clearRect(0, 0, W + 2, H + 72);
        c.save();
        c.translate(cx, cy + 60);
      }
      for (const [px, py, s, ph, spark] of stars) {
        const alpha =
          (0.63 + 0.36 * Math.sin(time * 1.4 + ph)) *
          Math.min(1, (H - 18 - py) / 88) *
          Math.min(1, (py + 60) / 70);
        if (spark) star(back, px - cx, py - cy, s * 3.6 + 1.6, alpha);
        else dot(back, px - cx, py - cy, s, "#d2e4ff", alpha);
      }

      for (const c of [back, front]) {
        const fore = c === front;
        c.globalAlpha = fore ? 0.7 : 0.34;
        const grad = c.createLinearGradient(-R, 0, R, 0);
        grad.addColorStop(0, "#b4efff");
        grad.addColorStop(0.35, "#83c1ff55");
        grad.addColorStop(0.66, "#bdb1ff66");
        grad.addColorStop(1, "#e5faff");
        c.shadowBlur = 7;
        c.shadowColor = "#71c6ff8c";
        c.strokeStyle = grad;
        c.lineWidth = fore ? 1.35 : 1;
        c.beginPath();
        c.ellipse(0, 21, R, r, incl, fore ? 0 : pi, fore ? pi : TAU);
        c.stroke();
        c.shadowBlur = 0;
      }
      // Trail samples stay on the same three-dimensional orbit as the centre of the sphere.
      for (let i = 0; i < 66; i++) {
        const t = i / 66,
          q = orbit(angle - 1.47 * t),
          c = q.z > 0 ? front : back;
        dot(c, q.x, q.y, 2.4 - 1.8 * t, "#9ae3ff", (0.68 - 0.68 * t) * (1 - lift));
        if (i % 6 === 0)
          dot(
            c,
            q.x + 4 * Math.cos(i),
            q.y + 6 * Math.sin(time * 2 + i),
            1.1,
            "#fff",
            0.88 * (1 - t) * (1 - lift),
          );
      }
      for (const t of [1.1, 3.95, 5.1]) {
        const q = orbit(t + time * 0.16);
        star(q.z > 0 ? front : back, q.x, q.y, 3.8, 0.68 + 0.28 * Math.cos(t + time * 2));
      }
      const dist = Math.hypot(dx, dy);
      if (dist > 2) {
        front.globalAlpha = Math.min(1, dist / 50) * 0.83;
        front.strokeStyle = "#b6dfff";
        front.lineWidth = 1.5;
        front.beginPath();
        front.moveTo(base.x, base.y);
        front.quadraticCurveTo(base.x + dx * 0.5 - dy * 0.09, base.y + dy * 0.5 + dx * 0.09, x, y);
        front.stroke();
        dot(front, base.x, base.y, 4, "#afe6ff", Math.min(1, dist / 50));
        dot(front, base.x, base.y, 8, "#abdaff", Math.min(0.23, dist / 100));
      }
      if (ripple < 0.52) {
        front.globalAlpha = (1 - ripple / 0.52) * 0.85;
        front.strokeStyle = "#b8eeff";
        front.lineWidth = 1.5;
        front.beginPath();
        front.arc(x, y, ballSize * 0.5 + 40 * (1 - (1 - ripple / 0.52) ** 2), 0, TAU);
        front.stroke();
      }
      back.restore();
      front.restore();
    }
    function render() {
      if (!W || !H) return;
      const q = orbit(angle),
        x = q.x + dx,
        y = q.y + dy;
      const z = q.z + (1 - q.z) * lift;
      const size = 0.935 + z * 0.17 + lift * 0.095;
      const onTop = z >= -0.44 || !!grab || Math.hypot(dx, dy) > 2;
      pos = { x, y };
      const readable = onTop ? 1 : clamp((Math.abs(x) - mainSize * 0.29) / (mainSize * 0.36), 0, 1);
      ball.style.zIndex = onTop ? "4" : "1";
      ball.style.opacity = onTop ? 1 : clamp((Math.abs(x) - mainSize * 0.12) / (mainSize * 0.32), 0, 1);
      ball.style.pointerEvents = readable > 0.06 ? "auto" : "none";
      // Scale the glass alone so the caption stays crisp and the touch target stays large.
      ball.style.transform = "translate(-50%,-50%) translate3d(" + x + "px," + y + "px,0)";
      glass.style.transform = "scale(" + size + ")";
      const shift = clamp(-vx * 0.012, -9, 9);
      const tx = clamp(cx + x + shift, tagW * 0.5 + 8, W - tagW * 0.5 - 8) - cx - x;
      const ty = (1 - size) * ballSize * 0.5;
      tag.style.transform = "translateX(-50%) translate(" + tx + "px," + ty + "px)";
      tag.style.setProperty("--pin", clamp(tagW * 0.5 - tx, 12, tagW - 12) + "px");
      tag.style.opacity = readable;
      shade.style.opacity = onTop ? clamp((mainSize * 0.86 - Math.hypot(x, y)) / 48, 0, 0.7) : 0;
      shade.style.backgroundPosition = "calc(50% + " + (x + 5) + "px) calc(50% + " + (y + 7) + "px)";
      drawScene(q, x, y);
    }
    function tick(dt) {
      if (motion.matches && paused) {
        dx = grab?.x || 0;
        dy = grab?.y || 0;
        vx = vy = lift = 0;
        render();
        return;
      }
      if (!paused) time += dt;
      ripple += dt;
      // Substeps bound the spring integrator across 60, 90 and 120 Hz displays.
      while (dt > 0) {
        const h = Math.min(dt, 1 / 180);
        dt -= h;
        const drag = !!grab;
        if (!drag) release += h;
        velocity += ((drag || release < 0.23 ? 0 : 1) - velocity) * (1 - Math.exp(-h * 6));
        if (!paused && !drag) angle += (velocity * h * TAU) / 9.6;
        const a = drag ? grab.x : 0,
          b = drag ? grab.y : 0;
        const k = drag ? 1900 : 242,
          damping = drag ? 80 : 18.4;
        vx += (k * (a - dx) - damping * vx) * h;
        vy += (k * (b - dy) - damping * vy) * h;
        dx += vx * h;
        dy += vy * h;

        const expand = drag || Math.hypot(dx, dy) > 6 ? 1 : hot ? 0.19 : 0;
        lift += (expand - lift) * (1 - Math.exp(-h * 17));
      }
      render();
    }

    let frame = 0,
      visible = true,
      disposed = false;
    function schedule() {
      if (!disposed && !frame && visible && !document.hidden && W && H) frame = requestAnimationFrame(animate);
    }
    function animate(t) {
      frame = 0;
      const dt = last ? Math.min((t - last) / 1000, 0.06) : 0;
      last = t;
      tick(dt);
      const moving =
        Math.abs(dx) + Math.abs(dy) + Math.abs(vx) + Math.abs(vy) > 0.01 ||
        Math.abs(lift - (hot ? 0.19 : 0)) > 0.001;
      if (!paused || (!motion.matches && (grab || moving))) schedule();
      else last = 0;
    }
    function refresh() {
      cancelAnimationFrame(frame);
      frame = last = 0;
      if (disposed || !visible || document.hidden) return;
      measure();
      render();
      if (!paused || grab || dx || dy || lift) schedule();
    }
    function move(e) {
      if (!grab || grab.id !== e.pointerId) return;
      const p = orbit(angle),
        s = ballSize * 0.615 + 6;
      const px = e.clientX - grab.px,
        py = e.clientY - grab.py;
      grab.distance = Math.max(grab.distance, Math.hypot(px, py));
      grab.x = clamp(grab.startX + px, -cx + s, cx - s) - p.x;
      grab.y = clamp(grab.startY + py, -cy + s + 37, H - cy - s) - p.y;
      schedule();
    }
    let openOnClick = false;
    function start(e) {
      if (grab || e.button !== 0 || !pos) return;
      openOnClick = false;
      grab = {
        id: e.pointerId,
        px: e.clientX,
        py: e.clientY,
        startX: pos.x,
        startY: pos.y,
        x: dx,
        y: dy,
        distance: 0,
        since: performance.now(),
      };
      ball.setPointerCapture(e.pointerId);
      schedule();
      velocity = 0;
      ball.classList.add("held");
      ripple = paused ? 2 : 0;
    }
    function stop(e) {
      if (!grab || e.pointerId !== grab.id) return;
      const tap = e.type === "pointerup" && grab.distance < 6 && performance.now() - grab.since < 440;
      grab = null;
      release = 0;
      hot = false;
      ball.classList.remove("held");
      const c = Math.min(1, 500 / (Math.hypot(vx, vy) || 1));
      vx *= c;
      vy *= c;
      if (ball.hasPointerCapture(e.pointerId)) ball.releasePointerCapture(e.pointerId);
      schedule();
      openOnClick = tap;
      if (!tap && !paused) ripple = 0;
    }
    ball.addEventListener("pointerdown", start);
    ball.addEventListener("pointermove", move);
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
      ball.addEventListener(event, stop);
    ball.addEventListener("click", (e) => {
      if (editorPreview || (e.detail !== 0 && !openOnClick)) e.preventDefault();
      openOnClick = false;
    });
    ball.onpointerenter = (e) => {
      hot = e.pointerType === "mouse" && !paused;
      schedule();
    };
    ball.onpointerleave = () => {
      hot = false;
      schedule();
    };
    ball.oncontextmenu = (e) => e.preventDefault();
    function pauseIcon() {
      pause.innerHTML =
        '<svg viewBox="0 0 24 24"><path d="' +
        (paused ? "M6 3 21 12 6 21Z" : "M5 4h5v16H5zM14 4h5v16h-5z") +
        '"/></svg>';
      pause.setAttribute("aria-label", paused ? "Запустить вращение" : "Приостановить вращение");
    }

    function setPaused(value) {
      paused = value;
      hot = false;
      if (paused) {
        // Keep the link reachable when the satellite is behind the portrait.
        if (Math.sin(angle) < -0.44) angle = Math.cos(angle) < 0 ? pi + 0.17 : -0.17;
        dx = dy = vx = vy = lift = 0;
        ripple = 2;
      }
      pauseIcon();
      refresh();
    }
    pause.onclick = () => setPaused(!paused);
    ball.addEventListener("focus", () => {
      if (ball.matches(":focus-visible")) setPaused(true);
    });
    function motionChanged() {
      setPaused(motion.matches);
    }
    motion.addEventListener("change", motionChanged);
    document.addEventListener("visibilitychange", refresh);
    const resize = new ResizeObserver(refresh);
    for (const node of [stage, tag, owner, ball]) resize.observe(node);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    });
    observer.observe(stage);
    pauseIcon();
    refresh();
    return {
      destroy() {
        disposed = true;
        cancelAnimationFrame(frame);
        observer.disconnect();
        resize.disconnect();
        document.removeEventListener("visibilitychange", refresh);
        motion.removeEventListener("change", motionChanged);
        return { angle, paused };
      },
    };
  }
  window.CardOrbit = { mount };
})();
