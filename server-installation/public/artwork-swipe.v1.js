(() => {
  "use strict";
  const rotate = document.currentScript?.dataset.rotate || "";
  const detailOnly = document.currentScript?.hasAttribute("data-detail-only");
  let start;
  function blocked(el) {
    return el?.closest?.("input,textarea,select,button,a,video[controls],audio[controls],[contenteditable=true],[role=slider]");
  }
  document.addEventListener("touchstart", e => {
    start = null;
    if (e.touches.length !== 1 || blocked(e.target)) return;
    if (detailOnly && !new URLSearchParams(location.search).has("token")) return;
    const t = e.touches[0], w = document.documentElement.clientWidth;
    if (t.clientX < 14 || t.clientX > w - 14) return;
    if (rotate && e.target.closest?.(rotate) && t.clientX > 64 && t.clientX < w - 64) return;
    start = [t.identifier,t.clientX,t.clientY,performance.now()];
  }, {passive:true,capture:true});
  document.addEventListener("touchcancel", () => {start = null;}, {passive:true});
  document.addEventListener("touchend", e => {
    if (!start) return;
    const [id,x,y,time] = start;
    start = null;
    if (e.touches.length || getSelection()?.type === "Range") return;
    const t = [...e.changedTouches].find(t => t.identifier === id);
    if (!t) return;
    const dx=t.clientX-x, dy=t.clientY-y;
    if (performance.now()-time>850 || Math.abs(dx)<55 || Math.abs(dx)<Math.abs(dy)*1.65) return;
    const key=dx<0?"ArrowRight":"ArrowLeft";
    const keyEvent=new KeyboardEvent("keydown",{key,code:key,bubbles:true,cancelable:true});
    if (!e.target.dispatchEvent(keyEvent)) e.preventDefault();
  }, {passive:false,capture:true});
})();