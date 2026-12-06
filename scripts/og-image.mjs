// Renders the social preview card: the full logo (the otter mark and the FOOTWEARFORCE wordmark, as
// in the header) on white, 1200×630, with no other text. The words for the card live in the page
// metadata. Run with `node scripts/og-image.mjs` from the repo root; it needs Google Chrome.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const logo = readFileSync("web/public/images/logo.png").toString("base64");
const dir = mkdtempSync(join(tmpdir(), "ff-og-"));

// The header's proportions: a 44px mark beside 18px semibold uppercase text tracked 0.12em, 8px apart.
// The lockup is scaled until it spans 1060 of the 1200px width.
const html = `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@600&display=block">
<style>
  html, body { margin: 0; width: 1200px; height: 630px; background: #ffffff; overflow: hidden; }
  body { display: flex; align-items: center; justify-content: center; }
  #lockup { display: flex; align-items: center; gap: 0.444em; font: 600 18px Inter, sans-serif; color: #101814; }
  #lockup img { width: 2.444em; height: 2.444em; }
  #lockup span { text-transform: uppercase; letter-spacing: 0.12em; margin-right: -0.12em; white-space: nowrap; }
</style></head><body>
<div id="lockup"><img src="data:image/png;base64,${logo}" alt=""><span>FootwearForce</span></div>
<script>
  document.fonts.ready.then(() => {
    const el = document.getElementById("lockup");
    el.style.fontSize = (18 * 1060 / el.getBoundingClientRect().width) + "px";
  });
</script></body></html>`;
writeFileSync(join(dir, "card.html"), html);

const out = "web/app/opengraph-image.png";
execFileSync(CHROME, [
  "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
  "--window-size=1200,630", "--virtual-time-budget=8000", `--screenshot=${join(process.cwd(), out)}`,
  `file://${join(dir, "card.html")}`,
], { stdio: "ignore" });
copyFileSync(out, "web/app/twitter-image.png");
writeFileSync("web/app/opengraph-image.alt.txt", "FootwearForce logo");
writeFileSync("web/app/twitter-image.alt.txt", "FootwearForce logo");
console.log(`Wrote ${out} and web/app/twitter-image.png`);
