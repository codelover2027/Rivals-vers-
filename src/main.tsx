import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary, FirebaseProvider } from './firebase.ts';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <FirebaseProvider>
      <App />
    </FirebaseProvider>
  </ErrorBoundary>
);
