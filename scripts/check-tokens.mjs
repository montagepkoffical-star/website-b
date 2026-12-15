import { readFileSync, readdirSync } from "node:fs";

const root = new URL("../app/product-hero/", import.meta.url);
const files = readdirSync(root).filter(name => /\.tsx$/.test(name)).map(name => new URL(name, root));
files.push(new URL("../app/RecommendedProducts.tsx", import.meta.url));
const catalog = new URL("../app/products/", import.meta.url);
files.push(...readdirSync(catalog).filter(name => /\.tsx$/.test(name)).map(name => new URL(name, catalog)));
const header = new URL("../app/header/", import.meta.url);
files.push(...readdirSync(header).filter(name => /\.tsx$/.test(name)).map(name => new URL(name, header)));
const footer = new URL("../app/footer/", import.meta.url);
files.push(...readdirSync(footer).filter(name => /\.tsx$/.test(name)).map(name => new URL(name, footer)));
const categories = new URL("../app/categories/", import.meta.url);
files.push(...readdirSync(categories).filter(name => /\.tsx$/.test(name)).map(name => new URL(name, categories)));
const homepage = new URL("../app/homepage/", import.meta.url);
files.push(...readdirSync(homepage).filter(name => /\.tsx$/.test(name)).map(name => new URL(name, homepage)));
const failures = [];
for (const file of files) {
  const name = file.pathname.split("/").at(-1);
  const text = readFileSync(file, "utf8");
  for (const [rule, pattern] of [
    ["raw color", /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch)\(/gi],
    ["direct foundation token", /--foundation-[\w-]+/g],
    ["arbitrary Tailwind visual value", /\b(?:bg|text|border|p|px|py|m|mx|my|gap|rounded|shadow|w|h)-\[[^\]]+\]/g],
    ["stock numeric visual utility", /\b(?:p|px|py|m|mx|my|gap|rounded|text|w|h)-(?:\d+(?:\.\d+)?)\b/g],
  ]) {
    if (pattern.test(text)) failures.push(`${name}: ${rule}`);
  }
}
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const foundationUses = [...css.matchAll(/var\((--foundation-[\w-]+)\)/g)];
for (const match of foundationUses) {
  const line = css.slice(0, match.index).split("\n").at(-1) + css.slice(match.index).split("\n")[0];
  if (!line.includes("--semantic-")) failures.push("globals.css: foundation token consumed outside a semantic declaration");
}
const headerCss = readFileSync(new URL("../app/header/header.css", import.meta.url), "utf8");
if (/#(?:[0-9a-f]{3,8})\b|\b(?:rgb|hsl|oklch)\(/i.test(headerCss)) failures.push("header.css: raw color");
for (const line of headerCss.replace(/@media\s*\([^)]*\)/g, "").split("\n")) {
  if (/var\(--foundation-[\w-]+\)/.test(line) && !line.includes("--semantic-")) failures.push("header.css: foundation token consumed directly");
  if (/\b(?:padding|margin|gap|border-radius|font-size|width|height|min-height|max-width|border-width|stroke-width)\s*:\s*[1-9][\d.]*\s*(?:px|rem|em|ms)\b/.test(line)) failures.push("header.css: raw visual value");
}
const footerCss = readFileSync(new URL("../app/footer/footer.css", import.meta.url), "utf8");
const catalogCss = readFileSync(new URL("../app/products/products.css", import.meta.url), "utf8");
const homepageCss = readFileSync(new URL("../app/homepage/homepage.css", import.meta.url), "utf8");
if (/#(?:[0-9a-f]{3,8})\b|\b(?:rgb|hsl|oklch)\(/i.test(homepageCss)) failures.push("homepage.css: raw color");
for (const line of homepageCss.replace(/@media\s*\([^)]*\)/g, "").split("\n")) {
  if (/var\(--foundation-[\w-]+\)/.test(line) && !line.includes("--semantic-")) failures.push("homepage.css: foundation token consumed directly");
  if (/\b(?:padding|margin|gap|border-radius|font-size|width|height|min-height|max-width|border-width|stroke-width)\s*:\s*[1-9][\d.]*\s*(?:px|rem|em|ms)\b/.test(line)) failures.push("homepage.css: raw visual value");
}
if (/#(?:[0-9a-f]{3,8})\b|\b(?:rgb|hsl|oklch)\(/i.test(catalogCss)) failures.push("products.css: raw color");
for (const line of catalogCss.replace(/@media\s*\([^)]*\)/g, "").split("\n")) {
  if (/var\(--foundation-[\w-]+\)/.test(line) && !line.includes("--semantic-")) failures.push("products.css: foundation token consumed directly");
  if (/\b(?:padding|margin|gap|border-radius|font-size|width|height|min-height|max-width|border-width|stroke-width)\s*:\s*[1-9][\d.]*\s*(?:px|rem|em|ms)\b/.test(line)) failures.push("products.css: raw visual value");
}
if (/#(?:[0-9a-f]{3,8})\b|\b(?:rgb|hsl|oklch)\(/i.test(footerCss)) failures.push("footer.css: raw color");
for (const line of footerCss.replace(/@media\s*\([^)]*\)/g, "").split("\n")) {
  if (/var\(--foundation-[\w-]+\)/.test(line) && !line.includes("--semantic-")) failures.push("footer.css: foundation token consumed directly");
  if (/\b(?:padding|margin|gap|border-radius|font-size|width|height|min-height|max-width|border-width|stroke-width)\s*:\s*[1-9][\d.]*\s*(?:px|rem|em|ms)\b/.test(line)) failures.push("footer.css: raw visual value");
}
for (const [sample, pattern] of [
  ["color: #fff", /#[0-9a-f]{3,8}\b/i],
  ["var(--foundation-white)", /--foundation-[\w-]+/],
  ["padding: 24px", /\bpadding\s*:\s*[1-9][\d.]*\s*px\b/],
]) if (!pattern.test(sample)) failures.push("token checker failed an invalid example");
if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else console.log(`Token policy passed for ${files.length} authored components and globals.css`);
