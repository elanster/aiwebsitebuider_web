const sharp = require("sharp"); const dir = process.argv[2]; const ys = process.argv[3].split(",");
(async () => { for (const y of ys) {
  const a = await sharp(`${dir}/ref-${y}.jpg`).resize(720).toBuffer(); const b = await sharp(`${dir}/new-${y}.jpg`).resize(720).toBuffer();
  await sharp({ create: { width: 1450, height: 450, channels: 3, background: "#f00" } }).composite([{ input: a, left: 0, top: 0 }, { input: b, left: 730, top: 0 }]).jpeg({ quality: 70 }).toFile(`${dir}/pair-${y}.jpg`); } })();
