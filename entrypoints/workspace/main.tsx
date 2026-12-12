import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from '../sidepanel/App';
import '../sidepanel/style.css';
import './desktop.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode><App fullPage /></StrictMode>,
);
