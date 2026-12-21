// The portal's fictional campus is decorative and uses no external assets.
export function Campus() {
  return (
    <svg className="campus" viewBox="0 0 580 220" aria-hidden="true">
      <defs>
        <linearGradient id="hills" x1="0" x2="1">
          <stop stopColor="#dcdfff" />
          <stop offset="1" stopColor="#afb6ed" />
        </linearGradient>
        <pattern id="windows" patternUnits="userSpaceOnUse" width="21" height="27">
          <path d="M6 20V9a5 5 0 0 1 10 0v11z" fill="#818acb" />
          <path d="M11 5v15M6 11h10" stroke="#b7bcf2" strokeWidth="1.5" />
        </pattern>
        <g id="tree">
          <path d="M0 0Q-26-3-5-59Q0-73 6-56Q26 0 0 0Z" fill="currentColor" />
          <path d="M0 18v-58m0 28L-7-21m7-4 6-7" fill="none" stroke="#535fa3" strokeWidth="1.6" />
        </g>
        <g id="wing">
          <rect width="178" height="94" fill="#bcc1f5" />
          <rect width="168" height="84" x="4" y="3" fill="url(#windows)" />
          <path d="M-5 0 12-23h150L183 0Z" fill="#777fc5" />
          <path d="M0 0h178M0 56h178M0 84h178" stroke="#939bdd" strokeWidth="4" />
        </g>
      </defs>
      <circle cx="399" cy="93" r="75" fill="#fff6d9" />
      <g fill="white" opacity=".8">
        <path d="M62 81q6-12 24-9 19-35 45-7 24-5 33 16zM388 56q7-13 20-9 12-26 33-5 14-2 21 14Z" />
      </g>
      <path d="M0 217Q110 127 172 136T336 124Q450 132 580 72V220H0" fill="#d7dbfb" />
      <path d="M0 220Q74 185 166 159T380 163Q508 106 580 101V220" fill="url(#hills)" />
      <g fill="none" stroke="#7882c4" strokeWidth="2" strokeLinecap="round">
        <path d="M174 50q6 0 9 6 3-6 10-6M210 37q4 0 7 4 2-4 7-4M482 83q4 0 7 5 2-5 7-5" />
      </g>
      <g color="#959ddd">
        <use href="#tree" transform="translate(505 171) scale(1.45)" />
        <use href="#tree" transform="translate(154 165) scale(1.16)" />
      </g>
      <use href="#wing" x="143" y="124" />
      <use href="#wing" x="312" y="124" />
      <path fill="#a0a7e3" d="M272 112V59h65v53z" />
      <path fill="#5766aa" d="M266 60l38-35 39 35Z" />
      <path fill="#7881cc" d="M266 60l38-35-12 35Z" />
      <path stroke="#485598" strokeWidth="2" d="M304 29V5" />
      <path d="M305 6q12-7 23 1v12q-11-8-23-1" fill="#6875c3" />
      <circle cx="304" cy="81" r="15" fill="#f7f7ff" stroke="#6775bc" strokeWidth="3" />
      <path d="M304 72v9l7 3" stroke="#5563ab" strokeWidth="2" fill="none" />
      <path d="M237 134h134v80H237Z" fill="#8d96da" />
      <path d="M232 136l72-42 73 42z" fill="#d7dbfd" stroke="#6774bd" strokeWidth="4" />
      <path d="M257 128l47-26 47 26Z" fill="#aab2e9" />
      <path d="M289 211v-37a15 15 0 0 1 30 0v37" fill="#505e9f" />
      <path d="M304 161v50" stroke="#818acd" strokeWidth="2" />
      {[245, 272, 336, 363].map((x) => (
        <g key={x} fill="#dee0ff">
          <rect x={x - 6} y="140" width="12" height="65" />
          <rect x={x - 10} y="140" width="20" height="5" />
          <rect x={x - 9} y="202" width="18" height="6" />
        </g>
      ))}
      <path d="M228 209h152m-158 7h164" stroke="#626fb4" strokeWidth="6" />
      <g color="#7d8acc">
        <use href="#tree" transform="translate(108 199) scale(1.32)" />
        <use href="#tree" transform="translate(449 197) scale(1.5)" />
      </g>
      <g color="#6476b9">
        <use href="#tree" transform="translate(139 205) scale(1.7)" />
        <use href="#tree" transform="translate(524 191) scale(2.05)" />
      </g>
      <path
        fill="#7583c7"
        d="M0 218q20-28 50-19 24-43 61-4 12-6 29 6 22-26 54 0 22-4 43 19H0M369 220q39-43 80-16 35-42 70-9 34-54 61-35v60Z"
      />
      <path fill="#5366aa" d="M0 220q60-20 91-8 50-28 107 8M422 220q62-36 95-14 36-21 63-18v32" />
    </svg>
  );
}
