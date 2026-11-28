// Builds the colorful how-to guides as PDFs (Letter, print-ready).
//   pnpm guides:build
// Words: scripts/guides/content.mjs. Screens: docs/guides/screens (refresh
// with scripts/guides/capture.cjs against the local demo data).
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { chromium } from "@playwright/test";

import { family, owner } from "./content.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const url = (p) => pathToFileURL(resolve(root, p)).href;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const COLORS = {
  sun: ["#ffd66b", "#fff4cf"],
  mint: ["#8fd8b5", "#e3f7ec"],
  sky: ["#8cc8f0", "#e2f2fc"],
  berry: ["#f07b9a", "#fde3ea"],
  tangerine: ["#ffaa66", "#ffedde"],
  lavender: ["#b9a2ee", "#efe8fd"],
};

const css = `
@font-face { font-family: Bodoni; src: url(${url("app/fonts/bodoni-moda-latin-wght-normal.woff2")}); font-weight: 400 900; }
@font-face { font-family: Bodoni; font-style: italic; src: url(${url("app/fonts/bodoni-moda-latin-wght-italic.woff2")}); font-weight: 400 900; }
@font-face { font-family: Source; src: url(${url("app/fonts/source-sans-3-latin-wght-normal.woff2")}); font-weight: 200 900; }
@page { size: 8.5in 11in; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; }
body { font-family: Source, sans-serif; color: #1f3b2d; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { width: 8.5in; height: 11in; position: relative; overflow: hidden; page-break-after: always; background: #fff9f5; }
.page:last-child { page-break-after: auto; }
h1, h2, h3 { font-family: Bodoni, serif; margin: 0; line-height: 1.02; }
.blob { position: absolute; border-radius: 50%; }
.ink { color: #1f3b2d; }

/* Cover */
.cover { background: #f4b4b6; }
.cover .inner { position: absolute; inset: 0.7in 0.7in auto 0.7in; }
.cover .logo { width: 1.25in; height: 1.25in; border-radius: 50%; border: 4px solid #1f3b2d; box-shadow: 6px 6px 0 #1f3b2d; transform: rotate(-6deg); background: #fff9f5; }
.kicker { display: inline-block; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; font-size: 11pt; background: #1f3b2d; color: #fff9f5; padding: 6px 14px; border-radius: 999px; }
.cover h1 { font-size: 46pt; font-weight: 900; margin-top: 18px; max-width: 6.6in; }
.cover p.line { font-size: 16pt; max-width: 5.4in; margin-top: 14px; line-height: 1.35; }
.cover .shot { position: absolute; right: 0.6in; bottom: -0.4in; transform: rotate(6deg); }

/* Phone and browser frames */
.phone { align-self: flex-start; flex: none; width: 2.75in; border: 5px solid #1f3b2d; border-radius: 34px; overflow: hidden; background: #fff; box-shadow: 10px 10px 0 #1f3b2d; }
.phone img { display: block; width: 100%; }
.browser { border: 4px solid #1f3b2d; border-radius: 16px; overflow: hidden; background: #fff; box-shadow: 9px 9px 0 #1f3b2d; }
.browser .bar { height: 22px; background: #1f3b2d; display: flex; gap: 6px; align-items: center; padding-left: 10px; }
.browser .bar i { width: 9px; height: 9px; border-radius: 50%; background: #f4b4b6; display: block; }
.browser .bar i:nth-child(2) { background: #ffd66b; } .browser .bar i:nth-child(3) { background: #8fd8b5; }
.browser img { display: block; width: 100%; }

/* Overview */
.overview { padding: 0.7in; }
.overview h2 { font-size: 40pt; font-weight: 900; }
.steps { display: grid; grid-template-columns: 1fr 1fr; gap: 0.3in; margin-top: 0.45in; }
.step { border: 3px solid #1f3b2d; border-radius: 26px; padding: 0.3in; box-shadow: 7px 7px 0 #1f3b2d; min-height: 2.6in; position: relative; }
.step .n { font-family: Bodoni, serif; font-weight: 900; font-size: 54pt; line-height: 1; }
.step h3 { font-size: 20pt; margin-top: 8px; }
.step p { font-size: 13pt; margin: 8px 0 0; line-height: 1.35; }
.note { margin-top: 0.4in; font-size: 12.5pt; line-height: 1.45; background: #fff; border: 2px dashed #1f3b2d; border-radius: 18px; padding: 14px 18px; }

/* Scene pages */
.band { position: absolute; left: 0; right: 0; top: 0; height: 3.15in; }
.scene .head { position: absolute; top: 0.55in; left: 0.65in; right: 0.65in; }
.badge { display: inline-flex; align-items: center; justify-content: center; width: 0.78in; height: 0.78in; border-radius: 50%; background: #1f3b2d; color: #fff9f5; font-family: Bodoni, serif; font-weight: 900; font-size: 28pt; box-shadow: 4px 4px 0 #fff9f5; }
.scene-tag { float: right; font-size: 9pt; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; background: #fff9f5; border: 2px solid #1f3b2d; padding: 4px 10px; border-radius: 999px; }
.scene h2 { font-size: 34pt; font-weight: 900; margin-top: 14px; max-width: 7in; }
.scene p.line { font-size: 15pt; line-height: 1.35; margin: 10px 0 0; max-width: 6.9in; font-weight: 600; }
.scene .body { position: absolute; top: 3.5in; left: 0.65in; right: 0.65in; bottom: 0.6in; display: flex; gap: 0.4in; }
.scene .body.wide { flex-direction: column; gap: 0.3in; }
.tips { flex: 1; display: flex; flex-direction: column; gap: 0.22in; }
.fun { margin-top: auto; border-radius: 22px; padding: 18px 20px; border: 3px solid #1f3b2d; box-shadow: 6px 6px 0 #1f3b2d; font-size: 13pt; line-height: 1.4; }
.fun b { display: block; font-family: Bodoni, serif; font-size: 17pt; margin-bottom: 4px; }
.tip { border: 2.5px solid #1f3b2d; border-radius: 18px; padding: 16px 16px 16px 54px; font-size: 14pt; line-height: 1.35; background: #fff; position: relative; }
.tip::before { content: "✓"; position: absolute; left: 15px; top: 15px; width: 25px; height: 25px; border-radius: 50%; background: #1f3b2d; color: #fff9f5; font-size: 13pt; text-align: center; line-height: 25px; font-weight: 900; }
.body.wide .tips { display: grid; grid-template-columns: 1fr 1fr; gap: 0.16in; }
.body.wide .tip { font-size: 11.5pt; }
.foot { position: absolute; left: 0.65in; right: 0.65in; bottom: 0.28in; font-size: 9pt; color: #1f3b2dcc; display: flex; justify-content: space-between; }

/* Closing */
.closing { background: #1f3b2d; color: #fff9f5; padding: 0.8in; }
.closing h2 { font-size: 40pt; font-weight: 900; color: #f4b4b6; }
.closing ul { margin: 0.35in 0 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 0.2in; }
.closing li { font-size: 14pt; max-width: 6.2in; line-height: 1.45; padding-left: 0.4in; position: relative; }
.closing li::before { content: ""; position: absolute; left: 0; top: 7px; width: 16px; height: 16px; border-radius: 50%; background: #ffd66b; }
.cards { display: grid; grid-template-columns: 1fr 1fr; gap: 0.22in; margin-top: 0.45in; }
.card { color: #1f3b2d; border-radius: 22px; padding: 16px 18px; font-size: 12pt; line-height: 1.4; border: 3px solid #fff9f5; }
.card b { display: block; font-family: Bodoni, serif; font-size: 16pt; margin-bottom: 4px; }
.closing .legal { position: absolute; left: 0.8in; right: 0.8in; bottom: 0.8in; font-size: 11pt; line-height: 1.45; border-top: 2px solid #f4b4b6; padding-top: 14px; color: #fff9f5d9; }
`;

function frame(shot, wide) {
  const img = `<img src="${url(`docs/guides/screens/${shot}`)}" alt="">`;
  return wide
    ? `<div class="browser"><div class="bar"><i></i><i></i><i></i></div>${img}</div>`
    : `<div class="phone">${img}</div>`;
}

function blobs(seed) {
  const picks = ["#ffd66b", "#8fd8b5", "#8cc8f0", "#f07b9a", "#b9a2ee", "#ffaa66"];
  return [0, 1, 2]
    .map((i) => {
      const c = picks[(seed + i * 2) % picks.length];
      const s = [1.6, 0.9, 0.55][i];
      const pos = ["right:-0.5in;top:-0.5in", "right:0.35in;top:2.75in", "left:-0.2in;top:2.7in"][i];
      return `<div class="blob" style="width:${s}in;height:${s}in;background:${c};opacity:.85;${pos}"></div>`;
    })
    .join("");
}

function render(guide) {
  const total = guide.scenes.length;
  const cover = `
  <section class="page cover">
    <div class="blob" style="width:4in;height:4in;background:#ffd66b;left:-1.2in;bottom:-1.4in"></div>
    <div class="blob" style="width:1.6in;height:1.6in;background:#8fd8b5;right:0.4in;top:0.5in"></div>
    <div class="blob" style="width:0.8in;height:0.8in;background:#8cc8f0;left:1.3in;top:7.1in"></div>
    <div class="inner">
      <img class="logo" src="${url("public/brand/logo-512.webp")}" alt="Smart Cookie">
      <div style="margin-top:28px"><span class="kicker">${esc(guide.kicker)}</span></div>
      <h1>${esc(guide.title)}</h1>
      <p class="line">${esc(guide.coverLine)}</p>
    </div>
    <div class="shot" style="${guide === owner ? "width:5.6in;transform:none;right:0.45in;bottom:0.55in" : ""}">${frame(guide.coverShot, guide === owner)}</div>
  </section>`;

  const overview = `
  <section class="page overview">
    <h2>${esc(guide.overview.title)}</h2>
    <div class="steps">
      ${guide.overview.steps
        .map(
          ([t, d, c], i) =>
            `<div class="step" style="background:${COLORS[c][0]}"><div class="n">${i + 1}</div><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`,
        )
        .join("")}
    </div>
    <div class="note">${
      guide === family
        ? "Everything works on your phone. Add Smart Cookie to your home screen from your browser's Share or menu button for one-tap ordering."
        : "Sign in at <b>/admin</b>. What you can see depends on your role: the owner sees everything; kitchen and ops staff see what their job needs."
    }</div>
    <div class="foot"><span>Smart Cookie · ${esc(guide.kicker)}</span><span>2</span></div>
  </section>`;

  const scenes = guide.scenes
    .map((s, i) => {
      const [strong, soft] = COLORS[s.color];
      return `
  <section class="page scene" style="background:${soft}">
    <div class="band" style="background:${strong}"></div>
    ${blobs(i)}
    <div class="head">
      <span class="badge">${i + 1}</span>
      <span class="scene-tag">Scene ${i + 1} of ${total}</span>
      <h2>${esc(s.title)}</h2>
      <p class="line">${esc(s.line)}</p>
    </div>
    <div class="body ${s.wide ? "wide" : ""}">
      ${s.wide ? `<div style="height:3.75in;overflow:hidden">${frame(s.shot, true)}</div>` : frame(s.shot, false)}
      <div class="tips">${s.tips.map((t) => `<div class="tip">${esc(t)}</div>`).join("")}${
        s.fun && !s.wide
          ? `<div class="fun" style="background:${strong}"><b>${esc(s.fun[0])}</b>${esc(s.fun[1])}</div>`
          : ""
      }</div>
    </div>
    <div class="foot"><span>Smart Cookie · ${esc(guide.kicker)}</span><span>${i + 3}</span></div>
  </section>`;
    })
    .join("");

  const closing = `
  <section class="page closing">
    <div class="blob" style="width:2.4in;height:2.4in;background:#f4b4b6;right:-1.1in;top:-1.1in;opacity:.9"></div>
    <div class="blob" style="width:0.7in;height:0.7in;background:#8fd8b5;right:0.5in;top:1.5in"></div>
    <h2>${esc(guide.closing.title)}</h2>
    <ul>${guide.closing.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
    ${
      guide.closing.cards
        ? `<div class="cards">${guide.closing.cards
            .map(([t, d, c]) => `<div class="card" style="background:${COLORS[c][0]}"><b>${esc(t)}</b>${esc(d)}</div>`)
            .join("")}</div>`
        : ""
    }
    <div class="legal">${esc(guide.closing.legal)}</div>
  </section>`;

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(guide.title)}</title><style>${css}</style></head><body>${cover}${overview}${scenes}${closing}</body></html>`;
}

// The project's Playwright may not match the browsers installed on this
// machine; PLAYWRIGHT_CHROMIUM lets you point at one (e.g. /opt/pw-browsers/chromium).
const browser = await chromium.launch(
  process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {},
);
for (const guide of [family, owner]) {
  const html = render(guide);
  // Intermediate HTML (holds absolute local paths): a temp folder, never the repo.
  const htmlPath = join(tmpdir(), guide === family ? "sc-family-guide.html" : "sc-owner-guide.html");
  writeFileSync(htmlPath, html);
  const page = await browser.newPage();
  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  const out = resolve(root, guide.file);
  mkdirSync(dirname(out), { recursive: true });
  await page.pdf({ path: out, preferCSSPageSize: true, printBackground: true });
  await page.close();
  console.log(`built ${guide.file}`);
}
await browser.close();
