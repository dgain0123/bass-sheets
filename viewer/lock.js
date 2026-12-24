// 鎖的歌 [R:song-lock]（2026-12-24）：網站上只有加密過的檔，輸入密碼後在瀏覽器裡解開，再交給 view.js 顯示。
// 用法：<form id="lock" data-salt="…">（裡面一個密碼欄、一個按鈕、一個 #lockmsg）；換譜時呼叫 songLock.open("pdf/….pdf.enc")。
(function () {
  const form = document.getElementById("lock"), box = document.getElementById("pdf"), msg = document.getElementById("lockmsg");
  const input = form.querySelector("input"), memo = "songlock:" + form.dataset.salt;
  const salt = Uint8Array.from(atob(form.dataset.salt), c => c.charCodeAt(0));
  let key = null, want = "", more = "", turn = 0, blob = "";
  const recall = () => { try { return localStorage.getItem(memo) || ""; } catch (e) { return ""; } };
  const keep = p => { try { p ? localStorage.setItem(memo, p) : localStorage.removeItem(memo); } catch (e) {} };
  const lockUi = on => { document.body.dataset.locked = on ? "1" : "0"; };
  async function derive(p) {
    const raw = await crypto.subtle.importKey("raw", new TextEncoder().encode(p), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({name: "PBKDF2", hash: "SHA-256", salt, iterations: 600000}, raw, {name: "AES-GCM", length: 256}, false, ["decrypt"]);
  }
  async function show(k, me) {
    const parts = await Promise.all([want, more].filter(Boolean).map(async u => {      // 選小調＝大調那份＋補丁 [R:minor-keys]，兩段都是加密的
      const r = await fetch(u);
      if (!r.ok) throw new Error("載不到譜，請重新整理");
      const d = await r.arrayBuffer();
      return crypto.subtle.decrypt({name: "AES-GCM", iv: d.slice(0, 12)}, k, d.slice(12)).catch(() => { throw new Error("密碼不對"); });
    }));
    if (me !== turn) return false;                       // 解到一半又按了別的譜：這次的不要了
    const old = blob;
    blob = URL.createObjectURL(new Blob(parts, {type: "application/pdf"}));
    box.src = blob;
    if (old) setTimeout(() => URL.revokeObjectURL(old), 60000);
    return true;
  }
  async function unlock(p) {
    msg.textContent = "開鎖中…";
    try {
      const k = await derive(p);
      if (await show(k, ++turn)) { key = k; keep(p); lockUi(false); }
      msg.textContent = "";
    } catch (e) {
      if (e.message === "密碼不對") keep("");
      lockUi(true);
      msg.textContent = e.message;
    }
  }
  form.onsubmit = e => { e.preventDefault(); if (input.value.trim()) unlock(input.value.trim()); };
  window.songLock = {
    open(u) {
      want = u;
      more = box.minor(u);
      if (key) show(key, ++turn).catch(e => { msg.textContent = e.message; lockUi(true); });
      else if (recall()) unlock(recall());
    },
  };
  lockUi(true);
})();
