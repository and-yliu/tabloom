import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

function ForestShield() {
  return <svg className="scene" viewBox="0 0 360 192" aria-hidden="true">
    <defs>
      <path id="fir" d="M0 0 -10 24H-6L-15 43H-9L-20 64H20L9 43H15L6 24H10Z" />
      <clipPath id="hills"><ellipse cx="180" cy="102" rx="168" ry="78" /></clipPath>
    </defs>
    <g clipPath="url(#hills)">
      <circle cx="180" cy="122" r="98" fill="#98c5ac" opacity=".2" />
      <circle cx="244" cy="69" r="23" fill="#f4c677" />
      <path fill="#a3c9b4" d="M30 144 106 71 180 124 264 90 340 145V185H30Z" />
      <path fill="#72a58c" d="M0 113Q70 96 180 147Q287 105 360 113V190H0Z" />
      <g fill="#427e62">
        <use href="#fir" transform="translate(82 81) scale(.95)" />
        <use href="#fir" transform="translate(109 101) scale(.7)" />
        <use href="#fir" transform="translate(279 74) scale(1.15)" />
        <use href="#fir" transform="translate(311 97) scale(.8)" />
        <path d="M0 129Q88 124 180 151Q268 117 360 136V190H0Z" />
      </g>
      <path fill="#285d49" d="M0 159Q91 131 179 158Q252 138 360 146V190H0Z" />
    </g>
    <path d="M180 39Q207 56 237 60V99Q237 148 180 173Q123 148 123 99V60Q153 56 180 39Z"
      fill="#20583f" stroke="#e1f0df" strokeWidth="5" strokeLinejoin="round" />
    <path d="M166 98V88a14 14 0 0 1 28 0v10" fill="none" stroke="#f6faf3" strokeWidth="6" />
    <rect x="157" y="95" width="46" height="36" rx="8" fill="#f6faf3" />
    <path d="M180 110v7" stroke="#20583f" strokeWidth="6" strokeLinecap="round" />
  </svg>;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <header><span aria-hidden="true">✳</span>Tabloom</header>
    <main>
      <ForestShield />
      <h1>This website is blocked</h1>
      <p>You blocked this site on this device. Check your blocklist to see when the block ends or allow access again.</p>
      <nav aria-label="Next steps">
        <a className="primary" href="./workspace.html">Open workspace</a>
        <a href="./workspace.html#blocked">Manage blocklist</a>
      </nav>
    </main>
  </StrictMode>,
);
