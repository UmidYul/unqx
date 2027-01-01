(() => {
  const page = document.querySelector("[data-posts-page]");
  if (!page) return;

  const composer = page.querySelector("[data-post-composer]");
  const writer = composer && createPostComposer(composer.querySelector("form"));
  initFeedTabs();
  if (composer) {
    function openComposer() {
      composer.showModal();
      writer.open();
    }
    page.querySelector("[data-post-open-composer]").addEventListener("click", openComposer);
    page.querySelector("[data-post-quick-compose]").addEventListener("click", openComposer);
    composer.addEventListener("close", writer.close);
    const cancel = async event => {
      event.preventDefault();
      if (composer.querySelector("form").ariaBusy !== "true" && await writer.dismiss()) composer.close();
    };
    composer.querySelector("[data-post-close-composer]").addEventListener("click", cancel);
    composer.addEventListener("cancel", cancel);
  }

  function initFeedTabs() {
    const nav = page.querySelector(".posts-filters nav");
    const layout = page.querySelector(".posts-layout");
    const count = page.querySelector(".posts-intro > span");
    const error = page.querySelector(".posts-feed-error");
    let results = page.querySelector(".posts-results");
    let loaded = new URL(location.href);
    let pending;

    const observer = window.IntersectionObserver && new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting && results.contains(entry.target)) void appendPosts(entry.target);
      }
    }, { rootMargin: "0px 0px 500px" });

    async function fetchFeed(url, signal) {
      const response = await fetch(url, { signal, headers: { "X-UNQX-Posts": "1" } });
      if (signal.aborted) return;
      if (response.redirected) {
        location.assign(response.url);
        return;
      }
      if (!response.ok) throw new Error("feed_failed");
      const template = document.createElement("template");
      template.innerHTML = await response.text();
      const next = template.content.querySelector("[data-posts-page]");
      if (!next) throw new Error("invalid_feed");
      return next;
    }

    function watchMore() {
      const link = results.querySelector(".posts-more");
      if (!link) return;
      link.textContent = "Показать ещё";
      link.removeAttribute("aria-busy");
      if (observer) {
        link.classList.add("is-watching");
        observer.observe(link);
      }
    }

    async function appendPosts(link) {
      if (pending) return;
      observer?.unobserve(link);
      pending = new AbortController();
      const { signal } = pending;
      link.classList.remove("is-watching");
      link.setAttribute("aria-busy", "true");
      link.textContent = "Загрузка…";
      try {
        const url = new URL(link.href);
        url.searchParams.set("post", "none");
        const next = await fetchFeed(url, signal);
        if (!next || signal.aborted) return;
        const list = next.querySelector(".posts-results");
        if (list?.dataset.feed !== results.dataset.feed) throw new Error("invalid_feed");
        const more = list.querySelector(".posts-more");
        if (more && Number(new URL(more.getAttribute("href"), url).searchParams.get("page")) <=
            Number(url.searchParams.get("page"))) throw new Error("invalid_page");
        const batch = document.createDocumentFragment();
        for (const item of list.querySelectorAll(".posts-item")) {
          if (!document.getElementById(item.id)) batch.append(item);
        }
        if (more) batch.append(more);
        link.replaceWith(batch);
        watchMore();
      } catch {
        if (signal.aborted) return;
        link.removeAttribute("aria-busy");
        link.textContent = "Не удалось загрузить. Повторить";
      } finally {
        if (!signal.aborted) pending = null;
      }
    }

    watchMore();
    page.addEventListener("click", event => {
      const link = event.target.closest(".posts-more");
      if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      void appendPosts(link);
    });

    // Guest links retain the server's sign-in redirect.
    if (!composer) return;

    function select(feed) {
      for (const link of nav.querySelectorAll("a")) {
        const value = new URL(link.href).searchParams.get("feed") || "all";
        if (value === feed) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      }
    }

    async function switchFeed(url, fromHistory = false) {
      observer?.disconnect();
      pending?.abort();
      pending = null;
      error.hidden = true;
      const feed = url.searchParams.get("feed") === "following" ? "following" : "all";
      select(feed);
      if (url.search === loaded.search) {
        results.removeAttribute("aria-busy");
        watchMore();
        if (!fromHistory && location.search !== loaded.search) history.pushState(null, "", url);
        return;
      }

      pending = new AbortController();
      const { signal } = pending;
      results.setAttribute("aria-busy", "true");
      try {
        const next = await fetchFeed(url, signal);
        if (!next || signal.aborted) return;
        const list = next.querySelector(".posts-results");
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
          watchMore();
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

  function showReply(form, post) {
    const discussion = form.closest(".posts-reader");
    const list = discussion.querySelector("#post-comments");
    const comment = post.comments.at(-1);
    const author = comment.author || {};
    const reply = document.createElement("article");
    reply.id = "post-comment-" + comment.id;
    reply.className = "posts-reply";
    const avatar = document.createElement(author.avatarUrl ? "img" : "span");
    avatar.className = "posts-avatar";
    if (author.avatarUrl) {
      avatar.src = author.avatarUrl;
      avatar.alt = "";
    } else {
      avatar.classList.add("posts-initials");
      avatar.textContent = author.initials || "UN";
    }
    const linked = /^\/(?![\/\\])/.test(author.profileHref);
    const name = document.createElement(linked ? "a" : "strong");
    if (linked) name.href = author.profileHref;
    name.className = "posts-author";
    name.textContent = author.name && !/@[^@\s]+\.[^@\s]+$/.test(author.name) ? author.name : "Резидент UNQX";
    const copy = document.createElement("div");
    copy.innerHTML = '<header></header><p></p><time class="posts-comment-time"></time>';
    copy.querySelector("header").append(name);
    copy.querySelector("p").textContent = comment.content;
    const date = new Date(comment.createdAt);
    const time = copy.querySelector("time");
    if (Number.isFinite(date.getTime())) {
      time.dateTime = date.toISOString();
      time.textContent = date.toLocaleString("ru-RU", {
        timeZone: "Asia/Tashkent", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
      });
    }
    reply.append(avatar, copy);
    list.querySelector(".posts-no-replies")?.remove();
    list.append(reply);
    form.reset();

    const count = post.commentsCount ?? post.comments.length;
    const update = node => {
      node.textContent = formatPostMetric(count);
      window.UNQMotion?.react(node, "count");
    };
    update(list.querySelector("h3 span"));
    const id = discussion.querySelector("[data-home-post-like]").dataset.postId;
    for (const button of page.querySelectorAll(`[data-home-post-like][data-post-id="${CSS.escape(id)}"]`)) {
      const link = button.parentElement.querySelector("[data-home-post-comment]");
      link.setAttribute("aria-label", "Открыть комментарии, " + count);
      update(link.querySelector("span"));
    }
    window.UNQMotion?.react(reply, "comment");
    reply.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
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
        if (data.post?.comments?.length) showReply(form, data.post);
        else window.location.assign(form.dataset.successHref + "#post-comments");
        return;
      }
      if (await writer.dismiss()) {
        composer.close();
        window.location.assign(form.dataset.successHref);
      }
    } catch {
      status.textContent = "Не удалось связаться с сервером. Повторите попытку.";
    } finally {
      form.ariaBusy = "false";
      controls.forEach(control => { control.disabled = false; });
      if (!isComment) writer.sync();
    }
  });
})();
