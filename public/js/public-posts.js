(() => {
  const page = document.querySelector("[data-posts-page]");
  if (!page) return;

  const composer = page.querySelector("[data-post-composer]");
  const writer = composer && createPostComposer(composer.querySelector("form"));
  if (composer) {
    // Guest links retain the server's sign-in redirect.
    initFeedTabs();
    const open = page.querySelector("[data-post-open-composer]");
    open.addEventListener("click", () => {
      composer.showModal();
      writer.open();
    });
    composer.addEventListener("close", writer.close);
    composer.querySelector("[data-post-close-composer]").addEventListener("click", () => composer.close());
    composer.addEventListener("cancel", event => {
      if (composer.querySelector("form").ariaBusy === "true") event.preventDefault();
    });
  }

  function initFeedTabs() {
    const nav = page.querySelector(".posts-filters nav");
    const layout = page.querySelector(".posts-layout");
    const count = page.querySelector(".posts-intro > span");
    const error = page.querySelector(".posts-feed-error");
    let results = page.querySelector(".posts-results");
    let loaded = new URL(location.href);
    let pending;

    function select(feed) {
      for (const link of nav.querySelectorAll("a")) {
        const value = new URL(link.href).searchParams.get("feed") || "all";
        if (value === feed) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      }
    }

    async function switchFeed(url, fromHistory = false) {
      pending?.abort();
      pending = null;
      error.hidden = true;
      const feed = url.searchParams.get("feed") === "following" ? "following" : "all";
      select(feed);
      if (url.search === loaded.search) {
        results.removeAttribute("aria-busy");
        if (!fromHistory && location.search !== loaded.search) history.pushState(null, "", url);
        return;
      }

      pending = new AbortController();
      const { signal } = pending;
      results.setAttribute("aria-busy", "true");
      try {
        const response = await fetch(url, { signal, headers: { "X-UNQX-Posts": "1" } });
        if (signal.aborted) return;
        if (response.redirected) {
          location.assign(response.url);
          return;
        }
        if (!response.ok) throw new Error("feed_failed");
        const template = document.createElement("template");
        template.innerHTML = await response.text();
        if (signal.aborted) return;
        const next = template.content.querySelector("[data-posts-page]");
        const list = next?.querySelector(".posts-results");
        const total = next?.querySelector(".posts-intro > span");
        if (list?.dataset.feed !== feed || !total) throw new Error("invalid_feed");
        if (!next.querySelector("[data-post-open-composer]")) {
          location.assign(url);
          return;
        }

        if (!fromHistory) history.pushState(null, "", url);
        loaded = url;
        count.textContent = total.textContent;
        list.classList.add("is-entering");
        results.replaceWith(list);
        results = list;

        const reader = next.querySelector("#post-discussion");
        layout.querySelector("#post-discussion")?.remove();
        layout.classList.toggle("has-reader", Boolean(reader));
        page.classList.toggle("is-reading", next.classList.contains("is-reading"));
        if (reader) {
          reader.classList.add("is-entering");
          layout.append(reader);
        }
      } catch {
        if (signal.aborted) return;
        select(results.dataset.feed);
        if (fromHistory) history.replaceState(null, "", loaded);
        error.hidden = false;
      } finally {
        if (!signal.aborted) {
          results.removeAttribute("aria-busy");
          pending = null;
        }
      }
    }

    nav.addEventListener("click", event => {
      const link = event.target.closest("a");
      if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey ||
          event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      void switchFeed(new URL(link.href));
    });
    window.addEventListener("popstate", () => {
      if (location.pathname === loaded.pathname) void switchFeed(new URL(location.href), true);
    });
  }

  const request = createHomeJsonRequester();
  page.addEventListener("submit", async event => {
    const form = event.target;
    if (!form.matches("[data-posts-submit]")) return;
    event.preventDefault();
    if (form.ariaBusy === "true") return;
    const input = form.elements.content;
    const content = input.value.trim();
    if (!content) {
      input.value = "";
      input.reportValidity();
      return;
    }
    const status = form.querySelector("[data-posts-form-status]");
    const isComment = form.dataset.kind === "comment";
    const payload = isComment ? { content } : { content, commentsEnabled: form.elements.commentsEnabled.checked };
    const controls = [...form.elements];
    form.ariaBusy = "true";
    controls.forEach(control => { control.disabled = true; });
    status.textContent = "";
    try {
      const { response, data } = await request(form.dataset.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!form.isConnected) return;
      if (response.status === 401) {
        window.location.assign("/login?next=" + encodeURIComponent(window.location.pathname + window.location.search));
        return;
      }
      if (!response.ok || !data.ok) {
        status.textContent = data.code === "PLAN_REQUIRED" ? "Публикации доступны с активной подпиской."
          : data.error || (isComment ? "Не удалось отправить комментарий." : "Не удалось опубликовать пост.");
        return;
      }
      if (isComment) {
        const comment = data.post?.comments?.at(-1);
        const hash = comment?.id ? "#post-comment-" + encodeURIComponent(comment.id) : "#post-comments";
        const url = new URL(form.dataset.successHref, window.location.origin);
        url.hash = hash;
        if (url.pathname === location.pathname && url.search === location.search) {
          window.history.replaceState(null, "", url.href);
          window.location.reload();
        } else {
          window.location.assign(url.href);
        }
        return;
      }
      window.location.assign(form.dataset.successHref);
    } catch {
      status.textContent = "Не удалось связаться с сервером. Повторите попытку.";
    } finally {
      form.ariaBusy = "false";
      controls.forEach(control => { control.disabled = false; });
      if (!isComment) writer.sync();
    }
  });
})();
