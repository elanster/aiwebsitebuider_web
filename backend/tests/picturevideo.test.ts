import { test } from "node:test";
import assert from "node:assert/strict";
import { pictureToVideo, videoRules, videoToPicture } from "../src/lib/picturevideo";

const CSS = `.hero img{width:100%;height:520px;object-fit:cover;border-radius:24px} .hero img:hover{opacity:.9} .card img::after{content:""} @media (max-width:600px){.hero img{height:300px}}`;
const PAGE = `<html><head><link rel="stylesheet" href="css/style.css"></head><body><section class="hero"><h1>Hi</h1><img class="hero-img" src="images/shop.jpg" alt="Our shop &amp; team" width="1200" height="800"></section>
<section class="band" style="background-image:url(images/b.jpg);padding:40px"><h2>Band</h2></section></body></html>`;
const files = () => [{ path: "index.html", content: PAGE }, { path: "css/style.css", content: CSS }];

test("Picture to video: a YouTube link plays in the picture's place as a silent looping background, and comes back as the picture", () => {
  const r = pictureToVideo(files(), "index.html", [0, 1], ["section", "img"], "background", "https://www.youtube.com/watch?v=dQw4w9WgXcQ", null); assert.ok(r.ok); if (!r.ok) return;
  const html = r.files[0].content;
  assert.match(html, /<iframe data-cms-video="background" src="https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?autoplay=1&amp;mute=1&amp;loop=1&amp;controls=0&amp;playsinline=1&amp;rel=0&amp;modestbranding=1&amp;playlist=dQw4w9WgXcQ"/);
  assert.match(html, / class="hero-img" id="[^"]*"| class="hero-img" width="1200" height="800" data-cms-was="/);
  assert.match(html, /title="Our shop &amp; team"/);
  assert.doesNotMatch(html, /<img /);
  // the website's picture rules are copied for the video (not hover-less rules inside @media, not ::after)
  assert.match(html, /<style data-cms-videos>\.hero \[data-cms-was\]\{width:100%;height:520px;object-fit:cover;border-radius:24px\}\.hero \[data-cms-was\]:hover\{opacity:\.9\}<\/style>/);
  // back to the picture: exactly as it was, and the copied rules go
  const b = videoToPicture(r.files, "index.html", [0, 1], ["section", "iframe"]); assert.ok(b.ok); if (!b.ok) return;
  assert.equal(b.files[0].content, PAGE);
});

test("Picture to video: an uploaded file becomes a file in the draft, with the picture as its still frame; player mode has controls", () => {
  const video = { name: "Shop Tour.MP4", type: "video/mp4" as const, b64: Buffer.from("fake mp4 bytes").toString("base64") };
  const r = pictureToVideo(files(), "index.html", [0, 1], ["section", "img"], "player", "", video); assert.ok(r.ok); if (!r.ok) return;
  assert.ok(r.files.some((f) => f.path === "videos/shop-tour.mp4" && f.b64));
  assert.match(r.files[0].content, /<video data-cms-video="player" src="videos\/shop-tour\.mp4" controls playsinline preload="metadata" poster="images\/shop\.jpg" aria-label="Our shop &amp; team"/);
  const big = { ...video, b64: "A".repeat(8_100_004) };
  assert.equal(pictureToVideo(files(), "index.html", [0, 1], ["section", "img"], "player", "", big).ok, false);
  assert.equal(pictureToVideo(files(), "index.html", [0, 1], ["section", "img"], "background", "https://example.com/page", null).ok, false);
  const mp4 = pictureToVideo(files(), "index.html", [0, 1], ["section", "img"], "background", "https://cdn.example.com/clip.mp4", null); assert.ok(mp4.ok);
  if (mp4.ok) assert.match(mp4.files[0].content, /<video data-cms-video="background" src="https:\/\/cdn\.example\.com\/clip\.mp4" autoplay muted loop playsinline preload="auto" poster="images\/shop\.jpg"/);
});

test("Picture to video: a block with a background picture gets the video behind its content, and its own style back afterwards", () => {
  const r = pictureToVideo(files(), "index.html", [1], ["section"], "background", "https://vimeo.com/76979871", null); assert.ok(r.ok); if (!r.ok) return;
  const html = r.files[0].content;
  assert.match(html, /<section data-cms-vbox="background-image:url\(images\/b\.jpg\);padding:40px" style="background-image:url\(images\/b\.jpg\);padding:40px;position:relative;isolation:isolate;overflow:hidden" class="band"><iframe data-cms-video="background" src="https:\/\/player\.vimeo\.com\/video\/76979871\?background=1&amp;autoplay=1&amp;muted=1&amp;loop=1"[^>]*z-index:-1;pointer-events:none"><\/iframe><h2>Band/);
  assert.equal(pictureToVideo(files(), "index.html", [1], ["section"], "player", "https://vimeo.com/76979871", null).ok, false);
  // a second video replaces the first, never stacks
  const again = pictureToVideo(r.files, "index.html", [1], ["section"], "background", "https://youtu.be/dQw4w9WgXcQ", null); assert.ok(again.ok); if (!again.ok) return;
  assert.equal((again.files[0].content.match(/data-cms-video=/g) ?? []).length, 1);
  assert.match(again.files[0].content, /data-cms-vbox="background-image:url\(images\/b\.jpg\);padding:40px"/);
  const b = videoToPicture(again.files, "index.html", [1, 0], ["section", "iframe"]); assert.ok(b.ok); if (!b.ok) return;
  assert.equal(b.files[0].content.replace(' style="background-image:url(images/b.jpg);padding:40px" class="band"', ' class="band" style="background-image:url(images/b.jpg);padding:40px"'), PAGE);
  // a video that was never a picture has nothing to go back to
  const plain = [{ path: "p.html", content: `<html><body><iframe src="https://www.youtube-nocookie.com/embed/x"></iframe></body></html>` }];
  assert.equal(videoToPicture(plain, "p.html", [0], ["iframe"]).ok, false);
});

test("Use a picture: a built-in video with a still picture becomes that picture, and its pause button goes", () => {
  const html = `<html><body><section class="hero" data-video-bg><div class="window"><video class="v" muted loop playsinline autoplay poster="images/toys.jpg" width="640" height="640" aria-label="Wooden toys"></video><button class="video-toggle" type="button" data-video-toggle aria-label="Pause the video"></button></div></section></body></html>`;
  const r = videoToPicture([{ path: "index.html", content: html }], "index.html", [0, 0, 0], ["section", "div", "video"]); assert.ok(r.ok); if (!r.ok) return;
  const out = r.files[0].content;
  assert.match(out, /<img src="images\/toys\.jpg" alt="Wooden toys" class="v" width="640" height="640" style="width:100%;height:100%;object-fit:cover;display:block">/);
  assert.doesNotMatch(out, /<video|data-video-toggle/);
  // a video with no still picture has nothing to show instead
  const bare = [{ path: "p.html", content: `<html><body><video src="videos/a.mp4"></video></body></html>` }];
  assert.equal(videoToPicture(bare, "p.html", [0], ["video"]).ok, false);
});

test("Picture to video: only 'img' rules outside @media are copied", () => {
  assert.equal(videoRules(`.a img,.b p{color:red}`), `.a [data-cms-was]{color:red}`);
  assert.equal(videoRules(`img{max-width:100%}`), `[data-cms-was]{max-width:100%}`);
  assert.equal(videoRules(`.a img.x{color:red} .a image{x:1}`), ``);
});
