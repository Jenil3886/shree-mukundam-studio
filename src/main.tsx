import '@fontsource/dm-sans';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/noto-sans-gujarati/gujarati-400.css';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './styles.css';
createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
