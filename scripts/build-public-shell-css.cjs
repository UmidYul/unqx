const fs = require("node:fs");
const path = require("node:path");
const postcss = require("postcss");

const directory = path.resolve(__dirname, "../public/css");
const source = path.join(directory, "public-card.css");
const output = path.join(directory, "public-shell.generated.css");
const themeScope = /^(?:body|html)?\[data-(?:card-theme|page-theme)(?:[=\]])/;

const css = postcss.parse(fs.readFileSync(source, "utf8"), { from: source });
// The full stylesheet still loads the theme fonts inside each public card and preview iframe.
css.walkAtRules("import", (rule) => {
  if (rule.params.includes("https://fonts.googleapis.com/")) rule.remove();
});

css.walkRules((rule) => {
  // Shell pages never set these theme attributes. Keep other selectors in a shared rule.
  const selectors = rule.selectors.filter((selector) => !themeScope.test(selector));
  if (selectors.length === rule.selectors.length) return;
  if (!selectors.length) rule.remove();
  else rule.selectors = selectors;
});
css.walkAtRules((rule) => {
  if (rule.nodes?.length === 0) rule.remove();
});
fs.writeFileSync(output, css.toString());
