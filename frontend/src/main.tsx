import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
// D2 (decidido pela usuária em 17/12): Nunito servida pelo próprio app (sem chamada ao Google Fonts),
// só o subconjunto latino e os pesos 400, 500, 700 e 800, com font-display: swap.
import '@fontsource/nunito/latin-400.css';
import '@fontsource/nunito/latin-500.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import './index.css';
import { App } from './App';
import { ModoDiscretoProvider } from './discreto/ModoDiscretoContext';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ModoDiscretoProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ModoDiscretoProvider>
  </StrictMode>,
);
