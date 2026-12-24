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
