function initCardViewer() {
  const status = document.querySelector("[data-card-status]");
  const setStatus = (message = "") => {
    if (!status) return;
    status.textContent = message;
    status.hidden = !message;
  };

  const like = document.querySelector("[data-card-like]");
  like?.addEventListener("click", async () => {
    if (like.disabled) return;
    const liked = like.getAttribute("aria-pressed") === "true";
    const csrfToken = document.querySelector('meta[name="csrf-token"]')?.content || "";
    setStatus();
    like.disabled = true;
    try {
      const response = await fetch(`/api/cards/nfc/${encodeURIComponent(like.dataset.cardLike)}/like`, {
        method: liked ? "DELETE" : "PUT",
        headers: { Accept: "application/json", "X-CSRF-Token": csrfToken },
      });
      if (response.status === 401) {
        location.assign(like.dataset.loginPath);
        return;
      }
      if (!response.ok) throw new Error("like_failed");
      const { viewerHasLiked, likesCount } = await response.json();
      like.setAttribute("aria-pressed", String(viewerHasLiked));
      like.querySelector("[data-card-like-count]").textContent = String(likesCount);
    } catch {
      setStatus("Не удалось обновить лайк. Попробуйте ещё раз.");
    } finally {
      like.disabled = false;
    }
  });

  const area = document.querySelector("[data-cards-viewer] .cards-touch-area");
  if (!area) return;
  const card = area.querySelector(".cards-object");
  const front = card.querySelector(".cards-front");
  const back = card.querySelector(".cards-back");
  const loadBack = () => {
    if (!back.dataset.src) return;
    back.src = back.dataset.src;
    delete back.dataset.src;
  };
  if (front.complete) loadBack();
  else {
    front.addEventListener("load", loadBack, { once: true });
    front.addEventListener("error", loadBack, { once: true });
  }
  area.addEventListener("pointerdown", loadBack, { once: true });
  area.addEventListener("click", loadBack, { once: true });
  const height = 2793 / 4444;
  const radius = 0.035;
  const edge = document.createDocumentFragment();
  const outline = [];

  for (const [corner, [x, y]] of [
    [1 - radius, radius], [1 - radius, height - radius],
    [radius, height - radius], [radius, radius],
  ].entries()) {
    for (let step = 0; step <= 6; step += 1) {
      const angle = ((corner - 1) + step / 6) * Math.PI / 2;
      outline.push([x + radius * Math.cos(angle), y + radius * Math.sin(angle)]);
    }
  }

  for (const [index, [x, y]] of outline.entries()) {
    const [nextX, nextY] = outline[(index + 1) % outline.length];
    const angle = Math.atan2(nextY - y, nextX - x);
    const strip = document.createElement("span");
    strip.className = "cards-edge";
    strip.style.left = `${(x + nextX) * 50}%`;
    strip.style.top = `${(y + nextY) * 50 / height}%`;
    strip.style.width = `${Math.hypot(nextX - x, nextY - y) * 100 + 0.08}%`;
    strip.style.transform = `translate(-50%, -50%) rotateZ(${angle}rad) rotateX(90deg)`;
    edge.append(strip);
  }
  card.append(edge);

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let pitch = 9;
  let yaw = -16;
  let targetPitch = pitch;
  let targetYaw = yaw;
  let frame = 0;
  let pointer = null;
  let dragged = false;

  const paint = () => {
    card.style.transform = `rotateX(${pitch}deg) rotateY(${yaw}deg)`;
  };

  function update() {
    const step = pointer ? 0.5 : 0.21;
    pitch += (targetPitch - pitch) * step;
    yaw += (targetYaw - yaw) * step;
    if (Math.abs(targetPitch - pitch) < 0.1 && Math.abs(targetYaw - yaw) < 0.1) {
      pitch = targetPitch;
      yaw = targetYaw;
      frame = 0;
    } else {
      frame = requestAnimationFrame(update);
    }
    paint();
  }

  function rotateTo(nextPitch, nextYaw) {
    targetPitch = nextPitch;
    targetYaw = nextYaw;
    if (reducedMotion.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      pitch = targetPitch;
      yaw = targetYaw;
      paint();
    } else if (!frame) {
      frame = requestAnimationFrame(update);
    }
  }

  function flip() {
    const facingFront = Math.cos(targetPitch * Math.PI / 180) * Math.cos(targetYaw * Math.PI / 180) >= 0;
    const side = facingFront ? 180 : 0;
    rotateTo(Math.round(targetPitch / 360) * 360, Math.round((targetYaw - side) / 360) * 360 + side);
  }

  area.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || pointer) return;
    area.setPointerCapture(event.pointerId);
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, scale: 360 / area.clientWidth };
    dragged = false;
    rotateTo(pitch, yaw);
  });

  area.addEventListener("pointermove", (event) => {
    if (event.pointerId !== pointer?.id) return;
    const x = event.clientX - pointer.x;
    const y = event.clientY - pointer.y;
    if (!dragged && Math.hypot(x, y) < 4) return;
    dragged = true;
    area.setAttribute("data-dragging", "");
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    rotateTo(targetPitch - y * pointer.scale, targetYaw + x * pointer.scale);
  });

  function endDrag(event) {
    if (event.pointerId !== pointer?.id) return;
    pointer = null;
    area.removeAttribute("data-dragging");
  }

  area.addEventListener("pointerup", endDrag);
  area.addEventListener("pointercancel", endDrag);
  area.addEventListener("lostpointercapture", endDrag);
  area.addEventListener("click", (event) => {
    if (!dragged || event.detail === 0) flip();
  });

  area.addEventListener("keydown", (event) => {
    const offset = {
      ArrowUp: [20, 0], ArrowDown: [-20, 0], ArrowLeft: [0, -20], ArrowRight: [0, 20],
    }[event.key];
    if (!offset) return;
    loadBack();
    event.preventDefault();
    rotateTo(targetPitch + offset[0], targetYaw + offset[1]);
  });
  area.disabled = false;
}

function initCatalogue(nav) {
  const main = nav.closest("main");
  const links = [...nav.querySelectorAll("a[data-category]")];
  const indicator = nav.querySelector(".cards-category-indicator");
  const error = main.querySelector("[data-catalogue-error]");
  let results = main.querySelector(".cards-results");
  let loadedUrl = location.href;
  let pending;

  function placeIndicator() {
    const current = nav.querySelector("[aria-current]");
    if (!current) return;
    indicator.style.width = current.offsetWidth + "px";
    indicator.style.transform = `translateX(${current.offsetLeft}px)`;
  }

  function select(category) {
    for (const link of links) {
      if (link.dataset.category === category) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    placeIndicator();
  }

  placeIndicator();
  nav.classList.add("has-indicator");
  if ("ResizeObserver" in window) {
    const resize = new ResizeObserver(placeIndicator);
    for (const link of links) resize.observe(link);
  } else {
    window.addEventListener("resize", placeIndicator);
  }

  async function navigate(url, { fromHistory = false, paging = false } = {}) {
    pending?.abort();
    error.hidden = true;
    const category = url.searchParams.get("category") || "general";
    select(category);
    if (category === results.dataset.category && (url.searchParams.get("page") || "1") === results.dataset.page) {
      results.removeAttribute("aria-busy");
      if (fromHistory) loadedUrl = url.href;
      else if (location.href !== loadedUrl) history.pushState(null, "", loadedUrl);
      return;
    }

    pending = new AbortController();
    const { signal } = pending;
    results.setAttribute("aria-busy", "true");
    try {
      const response = await fetch(url, { signal, headers: { "X-UNQX-Catalogue": "1" } });
      if (!response.ok) throw new Error("catalogue_failed");
      const template = document.createElement("template");
      template.innerHTML = await response.text();
      if (signal.aborted) return;
      const next = template.content.querySelector(".cards-results");
      if (!next || next.dataset.category !== category) throw new Error("invalid_catalogue");

      if (!fromHistory) history.pushState(null, "", response.url);
      else if (response.redirected) history.replaceState(null, "", response.url);
      loadedUrl = location.href;
      next.classList.add("is-entering");
      results.replaceWith(next);
      results = next;
      if (results.querySelector("[data-cards-viewer]")) initCardViewer();
      if (paging) {
        nav.querySelector("[aria-current]")?.focus({ preventScroll: true });
        window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      }
    } catch {
      if (signal.aborted) return;
      select(results.dataset.category);
      if (location.href !== loadedUrl) history.replaceState(null, "", loadedUrl);
      error.textContent = "Не удалось загрузить карты. Попробуйте ещё раз.";
      error.hidden = false;
    } finally {
      if (!signal.aborted) {
        results.removeAttribute("aria-busy");
        pending = null;
      }
    }
  }

  main.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest(".cards-categories a, .cards-pages a");
    if (!link || link.target || link.origin !== location.origin) return;
    event.preventDefault();
    navigate(new URL(link.href), { paging: Boolean(link.closest(".cards-pages")) });
  });
  window.addEventListener("popstate", () => navigate(new URL(location.href), { fromHistory: true }));
}

const categories = document.querySelector(".cards-categories");
if (categories) initCatalogue(categories);
initCardViewer();
