import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {PortraitLockOverlay} from './components/PortraitLockOverlay.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <>
    <App />
    <PortraitLockOverlay />
  </>,
);
