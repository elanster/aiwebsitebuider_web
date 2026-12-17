const sharp = require("sharp");
(async () => { for (const f of process.argv.slice(2)) { const img = sharp(f); const m = await img.metadata();
  const { data, info } = await img.ensureAlpha().resize(40, 40, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
  const a = (x, y) => data[(y * info.width + x) * 4 + 3]; let o = 0; for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) if (a(x, y) >= 245) o++;
  console.log(f.split("/").pop(), m.width + "x" + m.height, "alpha", m.hasAlpha, "edges", [a(20,0),a(0,20),a(39,20),a(20,39)].join(","), "opaque", (o/1600).toFixed(2)); } })();
