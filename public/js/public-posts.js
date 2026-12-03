(() => {
  const page = document.querySelector("[data-posts-page]");
  if (!page) return;

  const composer = page.querySelector("[data-post-composer]");
  if (composer) {
    const open = page.querySelector("[data-post-open-composer]");
    open.addEventListener("click", () => composer.showModal());
    composer.querySelector("[data-post-close-composer]").addEventListener("click", () => composer.close());
    composer.addEventListener("cancel", event => {
      if (composer.querySelector("form").ariaBusy === "true") event.preventDefault();
    });
  }

  const replyInput = page.querySelector('.posts-comment-form textarea');
  for (const button of page.querySelectorAll("[data-post-reply]")) {
    button.addEventListener("click", () => {
      if (!replyInput) return;
      if (!replyInput.value) replyInput.value = button.dataset.postReply + ", ";
      replyInput.focus();
    });
  }

  const request = createHomeJsonRequester();
  for (const form of page.querySelectorAll("[data-posts-submit]")) {
    form.addEventListener("submit", async event => {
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
      }
    });
  }
})();
