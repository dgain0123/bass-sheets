// 樂譜網頁的 PDF 框 [R:mobile-all-pages]（2026-12-14 使用者「電腦都沒問題但手機只能顯示一頁」）。
// 手機瀏覽器把 PDF 嵌在框框裡只給第一頁、不能往下滑 → 觸控裝置改成把每一頁畫成圖、整頁往下滑；電腦照舊用瀏覽器自己的 PDF 框。
// 用法：<div id="pdf"></div><script src="…/viewer/view.js"></script>，之後照舊設 pdf.src＝換檔、讀 pdf.src＝目前的檔。
(function () {
  const box = document.getElementById("pdf"), base = document.currentScript.src.replace(/[^/]*$/, "");
  let url = "", turn = 0, lib = null;
  const mobile = matchMedia("(pointer: coarse)").matches;
  const frame = mobile ? null : box.appendChild(document.createElement("iframe"));
  // [R:print-no-toolbar]（2026-12-22 使用者「我印譜的時候都會多一張這個害我多浪費一張紙」「每個樂器都要改」）：
  // 直接印網頁時，按鈕列自己佔掉第一張紙 → 列印時只留譜，一頁譜一張紙。
  const css = document.createElement("style");
  css.textContent = "@page{margin:0}@media print{html,body{margin:0;padding:0;background:#fff}body>:not(#pdf){display:none!important}" +
    "#pdf canvas{width:99%;height:auto;margin:0 auto;break-inside:avoid;break-after:page}#pdf canvas:last-child{break-after:auto}}";
  document.head.appendChild(css);
  // 電腦的譜在框裡，印網頁印不到譜 → ⌘P／Ctrl+P 改成跟「列印 PDF」按鈕一樣，開譜的 PDF 來印。
  if (frame) addEventListener("keydown", e => {
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "p") {
      e.preventDefault();
      document.getElementById("print").click();
    }
  });
  const load = () => lib || (lib = import(base + "pdf.min.mjs").then(m => {
    m.GlobalWorkerOptions.workerSrc = base + "pdf.worker.min.mjs";
    return m;
  }).catch(e => { lib = null; throw e; }));
  async function draw(u, me) {
    box.dataset.state = "loading";
    box.textContent = "載入中…";
    let task;
    try {
      const m = await load();
      task = m.getDocument({url: u, isEvalSupported: false});
      const doc = await task.promise, pages = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i), w = page.getViewport({scale: 1}).width;
        const px = Math.min(1600, Math.max(1200, box.clientWidth * (window.devicePixelRatio || 1)));   // 放大看也清楚、又不吃光手機記憶體
        const vp = page.getViewport({scale: px / w}), c = document.createElement("canvas");
        c.width = Math.round(vp.width);
        c.height = Math.round(vp.height);
        await page.render({canvasContext: c.getContext("2d"), viewport: vp}).promise;
        if (me !== turn) return;                       // 畫到一半又按了別的譜：這次的不要了
        pages.push(c);
        if (i === 1) box.textContent = "";
        box.appendChild(c);
      }
      box.dataset.state = "done";
    } catch (e) {
      if (me !== turn) return;
      box.dataset.state = "error";
      box.innerHTML = '<a target="_blank">畫面載不出來，按這裡直接開 PDF</a>';
      box.firstChild.href = u;
    } finally {
      if (task) task.destroy();
    }
  }
  Object.defineProperty(box, "src", {
    get: () => url,
    set: u => {
      url = u;
      if (frame) frame.src = u;
      else draw(u, ++turn);
    },
  });
})();
