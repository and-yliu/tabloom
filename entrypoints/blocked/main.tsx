import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

createRoot(document.getElementById('root')!).render(<StrictMode><main>
  <div className="logo">✳</div>
  <p>Tabloom</p>
  <h1>This website is blocked</h1>
  <p className="detail">You added this domain to your local website blocklist. You can allow it again from Tabloom’s side panel.</p>
</main></StrictMode>);
