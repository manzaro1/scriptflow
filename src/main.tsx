import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./globals.css";

// Recover from stale-deployment chunk errors that happen outside React render.
window.addEventListener('vite:preloadError', (e) => {
  const key = 'sf_chunk_reload';
  if (sessionStorage.getItem(key) !== '1') {
    sessionStorage.setItem(key, '1');
    e.preventDefault();
    window.location.reload();
  }
});

createRoot(document.getElementById("root")!).render(<App />);
