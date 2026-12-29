(() => {
  "use strict";
  function mount(root, mention, { editorPreview, previous } = {}) {
    const owner = root.querySelector(".unq-ref-avatar-wrap");
    if (!owner || !/^[A-Za-z0-9_-]+$/.test(mention.slug || "")) return;
    const stage = document.createElement("div");
    stage.className = "unq-orbit";
    // Each card render (including draft theme changes) mounts a fresh orbit.
    const style = getComputedStyle(root);
    const palette = window.UNQBrowserTheme.orbitPalette(root.dataset.cardTheme, {
      cardBg: style.getPropertyValue("--theme-card-bg"),
      accentColor: style.getPropertyValue("--theme-accent-color"),
      nameColor: style.getPropertyValue("--theme-name-color"),
    });
    for (const [name, value] of Object.entries(palette)) stage.style.setProperty("--orbit-" + name, value);
    stage.innerHTML =
      '<canvas aria-hidden="true"></canvas><canvas aria-hidden="true"></canvas><a class="unq-orbit-ball" draggable="false"><span class="unq-orbit-glass"><img alt="" draggable="false"></span><span class="unq-orbit-tag"><span dir="auto"></span></span></a>';
    const [back, front] = Array.from(stage.querySelectorAll("canvas"), (el) => el.getContext("2d"));
    if (!back || !front) return;
    const shade = document.createElement("span");
    shade.className = "unq-orbit-shade";
    owner.replaceWith(stage);
    stage.append(owner);
    owner.append(shade);
    const ball = stage.querySelector("a"),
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
      track,
      stars = [],
      angle = previous?.angle ?? -0.17,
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
      pos;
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
      track = back.createLinearGradient(-R, 0, R, 0);
      track.addColorStop(0, palette.line);
      track.addColorStop(0.35, palette.line + "66");
      track.addColorStop(0.66, palette.line + "80");
      track.addColorStop(1, palette.highlight);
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
      c.fillStyle = palette.highlight;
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
        else dot(back, px - cx, py - cy, s, palette.line, alpha);
      }

      for (const c of [back, front]) {
        const fore = c === front;
        c.globalAlpha = fore ? 0.7 : 0.34;
        c.shadowBlur = 7;
        c.shadowColor = palette.accent + "8c";
        c.strokeStyle = track;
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
        dot(c, q.x, q.y, 2.4 - 1.8 * t, palette.line, (0.68 - 0.68 * t) * (1 - lift));
        if (i % 6 === 0)
          dot(
            c,
            q.x + 4 * Math.cos(i),
            q.y + 6 * Math.sin(time * 2 + i),
            1.1,
            palette.highlight,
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
        front.strokeStyle = palette.highlight;
        front.lineWidth = 1.5;
        front.beginPath();
        front.moveTo(base.x, base.y);
        front.quadraticCurveTo(base.x + dx * 0.5 - dy * 0.09, base.y + dy * 0.5 + dx * 0.09, x, y);
        front.stroke();
        dot(front, base.x, base.y, 4, palette.highlight, Math.min(1, dist / 50));
        dot(front, base.x, base.y, 8, palette.line, Math.min(0.23, dist / 100));
      }
      if (ripple < 0.52) {
        front.globalAlpha = (1 - ripple / 0.52) * 0.85;
        front.strokeStyle = palette.line;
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
      const onTop = z >= -0.44 || !!grab || Math.hypot(dx, dy) > 2 || ball.matches(":focus-visible");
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
      if (motion.matches) {
        dx = grab?.x || 0;
        dy = grab?.y || 0;
        vx = vy = lift = 0;
        render();
        return;
      }
      time += dt;
      if (!grab) angle += (dt * TAU) / 9.6;
      ripple += dt;
      // Substeps bound the spring integrator across 60, 90 and 120 Hz displays.
      while (dt > 0) {
        const h = Math.min(dt, 1 / 180);
        dt -= h;
        const drag = !!grab;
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
      if (!motion.matches) schedule();
      else last = 0;
    }
    function refresh() {
      cancelAnimationFrame(frame);
      frame = last = 0;
      if (disposed || !visible || document.hidden) return;
      measure();
      render();
      if (!motion.matches) schedule();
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
      ball.classList.add("held");
      ripple = motion.matches ? 2 : 0;
    }
    function stop(e) {
      if (!grab || e.pointerId !== grab.id) return;
      const tap = e.type === "pointerup" && grab.distance < 6 && performance.now() - grab.since < 440;
      grab = null;
      hot = false;
      ball.classList.remove("held");
      const c = Math.min(1, 500 / (Math.hypot(vx, vy) || 1));
      vx *= c;
      vy *= c;
      if (ball.hasPointerCapture(e.pointerId)) ball.releasePointerCapture(e.pointerId);
      schedule();
      openOnClick = tap;
      if (!tap && !motion.matches) ripple = 0;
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
      hot = e.pointerType === "mouse" && !motion.matches;
      schedule();
    };
    ball.onpointerleave = () => {
      hot = false;
      schedule();
    };
    ball.oncontextmenu = (e) => e.preventDefault();

    function motionChanged() {
      hot = false;
      if (motion.matches) {
        // Keep the link reachable when the satellite is behind the portrait.
        if (Math.sin(angle) < -0.44) angle = Math.cos(angle) < 0 ? pi + 0.17 : -0.17;
        dx = dy = vx = vy = lift = 0;
        ripple = 2;
      }
      refresh();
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
    motionChanged();
    return {
      destroy() {
        disposed = true;
        cancelAnimationFrame(frame);
        observer.disconnect();
        resize.disconnect();
        document.removeEventListener("visibilitychange", refresh);
        motion.removeEventListener("change", motionChanged);
        return { angle };
      },
    };
  }
  window.CardOrbit = { mount };
})();
