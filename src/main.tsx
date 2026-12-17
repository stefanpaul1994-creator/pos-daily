import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import './lib/sandbox';
import App from './App';
import { StoreProvider } from './lib/store';
import { ToastProvider } from './components/ui';
import { QuickAddProvider } from './components/QuickAdd';
import { ErrorBoundary } from './components/ErrorBoundary';

registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <StoreProvider>
        <ToastProvider>
          <QuickAddProvider>
            <App />
          </QuickAddProvider>
        </ToastProvider>
      </StoreProvider>
    </ErrorBoundary>
  </StrictMode>,
);
