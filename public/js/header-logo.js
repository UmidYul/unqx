(() => {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  if (motion.matches || document.hidden) return;

  async function animate(logo) {
    // A cached single-play WebP can reopen on its last frame. Give the same
    // bytes a fresh playback URL while keeping the static src and its sizing.
    const response = await fetch(logo.dataset.headerMotion, { cache: "force-cache" });
    if (!response.ok) return;
    const data = await response.blob();
    if (motion.matches || document.hidden || !logo.offsetWidth) return;
    const url = URL.createObjectURL(data);
    const restore = () => {
      logo.removeAttribute("srcset");
      URL.revokeObjectURL(url);
      motion.removeEventListener("change", restore);
      window.removeEventListener("pagehide", restore);
    };
    // The single-play animation ends on the exact wordmark. Leave it in place
    // to avoid switching renderers or cutting off a slow first decode.
    motion.addEventListener("change", restore);
    window.addEventListener("pagehide", restore);
    logo.srcset = url;
    logo.decode().catch(restore);
  }

  for (const logo of document.querySelectorAll("img[data-header-motion]")) {
    if (logo.offsetWidth) animate(logo).catch(() => {}); // Static logo stays available offline.
  }
})();
