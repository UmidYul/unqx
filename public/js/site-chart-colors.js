(() => {
  if (typeof Chart === "undefined") return;

  const root = document.documentElement;
  let colors;

  // Scriptable dataset colors are recalculated when an existing chart redraws.
  window.siteChartColor = name => () => colors[name];
  function refresh() {
    const tokens = getComputedStyle(root);
    colors = {
      series: tokens.getPropertyValue("--site-chart-series").trim(),
      accent: tokens.getPropertyValue("--site-chart-accent").trim(),
      grid: tokens.getPropertyValue("--site-chart-grid").trim(),
    };
    Chart.defaults.color = tokens.getPropertyValue("--site-muted").trim();
    Chart.defaults.borderColor = colors.grid;
    for (const chart of Object.values(Chart.instances)) chart.update("none");
  }

  refresh();
  window.addEventListener("unqx:appearancechange", refresh);
})();
