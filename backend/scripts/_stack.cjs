const sharp = require("sharp"); const [dir, out, ...ys] = process.argv.slice(2);
(async () => { const parts = ys.map((y, i) => ({ input: `${dir}/pair-${y}.jpg`, left: 0, top: i * 455 }));
  const big = await sharp({ create: { width: 1450, height: ys.length * 455, channels: 3, background: "#000" } }).composite(parts).png().toBuffer();
  await sharp(big).resize(1100).jpeg({ quality: 65 }).toFile(out); })();
