import '@fontsource/dm-sans';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/noto-sans-gujarati/gujarati-400.css';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import App from './App';
import { observeBrowserErrors, reportBrowserError } from './data/browserErrors';
import './styles.css';
import './studio-refinement.css';
import { startStudioApp, appScope } from './pwa';
function canonicalStudioDestination() {
  const configured =
    import.meta.env.VITE_STUDIO_CANONICAL_URL ||
    (window.location.hostname === 'studio-shreecapture.onrender.com'
      ? 'https://shree-capture-api.onrender.com'
      : undefined);
  if (!configured) return;
  try {
    const target = new URL(configured);
    if (
      target.protocol !== 'https:' ||
      target.username ||
      target.password ||
      target.pathname !== '/' ||
      target.search ||
      target.hash ||
      target.origin === window.location.origin
    )
      return;
    target.pathname = window.location.pathname;
    target.search = window.location.search;
    target.hash = window.location.hash;
    return target.href;
  } catch {
    return;
  }
}

const destination = canonicalStudioDestination();
if (destination) {
  window.location.replace(destination);
} else {
  startStudioApp();
  observeBrowserErrors();
  // A data router lets Settings pause links, programmatic navigation and history traversal.
  const router = createBrowserRouter([{ path: '*', element: <App /> }], {
    basename: location.pathname.startsWith(appScope) ? appScope : undefined,
  });
  createRoot(document.getElementById('root')!).render(
    <RouterProvider
      router={router}
      onError={() => reportBrowserError('render')}
    />,
  );
}
