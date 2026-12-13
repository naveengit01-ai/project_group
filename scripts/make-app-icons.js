// Makes the launcher icons and splash screens of both Android apps, and the
// website's favicon, from the logos in src/lib/brandMarks.js. Run it after
// changing a logo:
//   node scripts/make-app-icons.js
//
// 1. Draws each app's source images into assets/user/ (DWJD) and
//    assets/rider/ (DWJD Rider): icon-only.png, icon-foreground.png,
//    icon-background.png, splash.png, splash-dark.png, and
//    playstore-icon-512.png for a Play Store listing.
// 2. Turns them into Android resources with @capacitor/assets. DWJD's go to
//    android/app/src/main/res. DWJD Rider's go to android/app/src/rider/res,
//    the rider build's own resources, which replace main's in that app.
// 3. Writes public/favicon.svg, the DWJD logo for dwjd.online.
import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { iconSvg } from "../src/lib/brandMarks.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mainRes = path.join(root, "android", "app", "src", "main", "res");
const riderRes = path.join(root, "android", "app", "src", "rider", "res");
const assetsCli = path.join(root, "node_modules", "@capacitor", "assets", "bin", "capacitor-assets");
const PAGE = "#0a0a0a"; // the app's page colour (src/index.css)

const render = (svg, size) => sharp(Buffer.from(svg)).resize(size, size).png();

async function drawSources(app) {
  const dir = path.join(root, "assets", app);
  fs.mkdirSync(dir, { recursive: true });
  const out = (name) => path.join(dir, name);

  // Older Android shows this image as it is (rounded square) or cut to a circle.
  await render(iconSvg(app, { radius: 200, markScale: 0.84 }), 1024).toFile(out("icon-only.png"));
  // Android 8+: the launcher crops background + foreground to its own shape,
  // so the mark stays well inside the middle.
  await render(iconSvg(app, { background: false, markScale: 0.62 }), 1024).toFile(out("icon-foreground.png"));
  await render(iconSvg(app, { mark: false }), 1024).toFile(out("icon-background.png"));
  await render(iconSvg(app, { markScale: 0.84 }), 512).toFile(out("playstore-icon-512.png"));

  // Splash: the icon in the middle of the app's dark page.
  const tile = await render(iconSvg(app, { radius: 230, markScale: 0.84 }), 720).toBuffer();
  for (const name of ["splash.png", "splash-dark.png"]) {
    await sharp({ create: { width: 2732, height: 2732, channels: 4, background: PAGE } })
      .composite([{ input: tile, gravity: "centre" }])
      .png()
      .toFile(out(name));
  }
}

// path (relative to dir) -> content hash, for every file under dir
function snapshot(dir) {
  const files = new Map();
  const walk = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else files.set(path.relative(dir, full), createHash("sha1").update(fs.readFileSync(full)).digest("hex"));
    }
  };
  walk(dir);
  return files;
}

function generate(app) {
  execFileSync(process.execPath, [assetsCli, "generate", "--android", "--assetPath", path.join("assets", app)], {
    cwd: root,
    stdio: ["ignore", "ignore", "inherit"],
  });
}

for (const app of ["user", "rider"]) await drawSources(app);

// The generator only writes to main/res: run it for the rider app, move what
// it changed into rider/res, then run it for DWJD, which rewrites the same files.
const manifest = path.join(root, "android", "app", "src", "main", "AndroidManifest.xml");
const manifestBefore = fs.readFileSync(manifest);
const before = snapshot(mainRes);
generate("rider");
const changed = [...snapshot(mainRes)].filter(([file, hash]) => before.get(file) !== hash).map(([file]) => file);
// Start the rider's images afresh (its values/strings.xml stays).
for (const entry of fs.existsSync(riderRes) ? fs.readdirSync(riderRes) : []) {
  if (/^(mipmap|drawable)/.test(entry)) fs.rmSync(path.join(riderRes, entry), { recursive: true });
}
for (const file of changed) {
  fs.mkdirSync(path.dirname(path.join(riderRes, file)), { recursive: true });
  fs.copyFileSync(path.join(mainRes, file), path.join(riderRes, file));
}
generate("user");
// It also rewrites the manifest's icon lines, which already say the same thing.
fs.writeFileSync(manifest, manifestBefore);

fs.writeFileSync(path.join(root, "public", "favicon.svg"), iconSvg("user", { size: 64, radius: 230, markScale: 0.84 }));

console.log(`DWJD icons and splash screens: android/app/src/main/res`);
console.log(`DWJD Rider: ${changed.length} files in android/app/src/rider/res`);
console.log(`Website favicon: public/favicon.svg`);
