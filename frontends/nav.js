// Backward-compat loader: older pages included only nav.js.
// New shared UI + routing lives in app.js.
(function ensureApp() {
  if (window.APP && typeof window.APP.init === "function") return;
  
  const scripts = ['config.js', 'app.js'];
  
  function loadScript(index) {
    if (index >= scripts.length) return;
    
    const src = scripts[index];
    const existing = document.querySelector(`script[src$="${src}"]`);
    
    if (existing) {
      loadScript(index + 1);
      return;
    }
    
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => loadScript(index + 1);
    s.onerror = () => console.error(`Failed to load ${src}`);
    document.head.appendChild(s);
  }
  
  loadScript(0);
})();