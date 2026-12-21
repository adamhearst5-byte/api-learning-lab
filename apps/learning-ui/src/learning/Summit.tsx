// Original landscape for the learning path. Keep the peaks anchored on the
// right so that the illustration crops independently of the lesson heading.
export function Summit() {
  return (
    <svg
      className="study-art"
      viewBox="0 0 840 284"
      preserveAspectRatio="xMaxYMax slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x2="0.1" y2="1">
          <stop stopColor="#a89ffb" />
          <stop offset=".48" stopColor="#f7c5da" />
          <stop offset=".8" stopColor="#ffe6be" />
        </linearGradient>
        <linearGradient id="mist">
          <stop stopColor="#eeedff" />
          <stop offset=".14" stopColor="#eeedff" stopOpacity=".98" />
          <stop offset=".45" stopColor="#eeeaff" stopOpacity=".38" />
          <stop offset=".78" stopColor="#eeeaff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="rock" x2=".35" y2="1">
          <stop stopColor="#7561dd" />
          <stop offset="1" stopColor="#4645ae" />
        </linearGradient>
        <linearGradient id="slope" x2=".3" y2="1">
          <stop stopColor="#5153b4" />
          <stop offset="1" stopColor="#292872" />
        </linearGradient>
        <linearGradient id="path" x2="0" y2="1">
          <stop stopColor="#ffedc1" />
          <stop offset="1" stopColor="#ffa875" />
        </linearGradient>
        <g id="spruce">
          <path d="M0 0l-11 25 5-2-10 19 8-3-13 24 10-4-14 26 21-4v14h7V81l22 5-14-26 10 4L8 39l9 4-11-21 5 4Z" />
        </g>
        <path id="birds" d="M0 0q7-2 12 4Q16-4 24-4q-6 2-11 11Q7 1 0 0" />
      </defs>
      <path fill="url(#sky)" d="M0 0h840v284H0z" />
      <circle cx="487" cy="121" r="98" fill="#ffdbbc" opacity=".18" />
      <circle cx="487" cy="121" r="74" fill="#fff4c5" opacity=".27" />
      <circle cx="487" cy="121" r="55" fill="#fff3ca" />
      <g fill="#fff2ee" opacity=".7">
        <path d="M176 85q26-6 58-6 14-16 44-12 25-33 63-10 21-2 34 18l65 7zm471-20q25-9 60-8 22-22 49-13 19-34 59-20l25 17v26ZM312 118q23-7 50-6 23-23 57-6l42 9zm347-16 52-14q26-8 41 1l37 9Z" />
        <path d="M387 32q10-3 24-3 11-9 21-2l21 4zM526 82l88-3-28 6z" />
      </g>
      <g fill="#4c428d">
        <use href="#birds" transform="translate(404 70) rotate(-8) scale(.8)" />
        <use href="#birds" transform="translate(382 85) scale(.55)" />
        <use href="#birds" transform="translate(441 50) rotate(14) scale(.45)" />
      </g>
      <path
        fill="#ca9ace"
        d="M0 192 160 106l53 34 25-7 30 16 61-32 27 8 57-34 48 43 27-9 49 24 31-18 105-47 67 23 46-39 64 32v184H0Z"
      />
      <path
        fill="#9887e6"
        d="M0 205 275 105l18 18 19 6 40 33 55 5 63-27 39-1 96 36 131-41 64-48 40 16v182H0Z"
      />
      <path
        fill="#fee3de"
        d="m275 105 18 18 19 6 40 33-38-18-16-2-6-13-14 4-12-12-24 4ZM800 86l40 16v14l-31-13-4 10-10-7-26 5Z"
      />
      <path fill="#ad96ea" d="m329 201 116-55 36 14 39-28 62 40 87 20 24 92H220Z" />
      <path fill="#7a6ad2" d="m477 197 54-37 26 4 49-22 34 13 82-53 37 28 35 2 46-20v172H370Z" />
      <path
        fill="url(#rock)"
        d="m342 225 95-45 55-21 34-33 22-6 66-65 42 43 17 3 53 50 44 14 70 55v64H271Z"
      />
      <path fill="#9e84eb" d="m614 55-20 58-42 54-46 3-62 48-102 7 150-66 34-33 22-6Z" />
      <path fill="#5a4ac1" d="m614 55 15 40 18 25-6 13 27 17 14 36-26-15-19-26-13-1-21-37Z" />
      <path
        fill="#fbe4eb"
        d="m614 55 42 43 17 3 32 31-37-18-12 4-21-17-8 6-14-21-14 26-17-1-29 28-4-10-30 9 7-12 22-6Z"
      />
      <path fill="#fff8ee" d="m614 55-1 31-14 26-17-1 13-19-32 24Z" />
      <path fill="#d4befc" d="m614 55 42 43 17 3 9 9-24-4-6 4-24-26 7 17-8 6-14-21Z" />
      <path fill="#ed805e" d="M615 15q11-6 19-2t21-1l-7 10 8 5q-10 5-20 2t-21 2Z" />
      <path stroke="#493777" strokeWidth="2.8" d="M614 56V12" />
      <path fill="#6659bf" d="M40 284v-98l103-29 97 12 54-13 55 18 67 31 85 15 162 64Z" />
      <path
        fill="#7166d8"
        d="m0 284 203-66 90 2 79-13 59 12 78-30 49-13 32-35 43 20 47 19 40-7 58-24 62-12v147Z"
      />
      <path fill="#5649b0" d="m260 284 157-37 36-18 96-11 73-37 58-1 101-40 59 38v106Z" />
      <path fill="url(#slope)" d="M350 284q40-48 142-52l67-4 116-40 46-5 65-26 54-28v155Z" />
      <path
        fill="url(#path)"
        d="M394 284c42-37 152-22 161-48 7-20-72-16-51-32 24-18 90-10 113-25 20-13-32-24-28-38 4 14 66 23 41 41-18 15-90 13-107 23-15 10 72 10 57 36-16 26-94 19-116 43Z"
      />
      <g fill="#5144aa">
        {Array.from({ length: 24 }, (_, i) => (
          <use
            key={i}
            href="#spruce"
            transform={
              'translate(' +
              (260 + i * 8) +
              ' ' +
              (176 + i * 2 - ((i * 37) % 25)) +
              ') scale(' +
              (0.25 + (i % 4) * 0.055) +
              ')'
            }
          />
        ))}
      </g>
      <g fill="#343183">
        {Array.from({ length: 26 }, (_, i) => (
          <use
            key={i}
            href="#spruce"
            transform={
              'translate(' +
              (640 + i * 9) +
              ' ' +
              (195 - i * 2.7 - ((i * 23) % 32)) +
              ') scale(' +
              (0.37 + (i % 5) * 0.07) +
              ')'
            }
          />
        ))}
      </g>
      <path fill="#28236c" d="M0 254q200-63 327-20l86 50H0zm561 30 77-31 55-3 65-44 82-5v83Z" />
      <g fill="#28236c">
        {[
          [703, 179, 0.9],
          [728, 135, 1.3],
          [763, 161, 0.9],
          [790, 102, 1.5],
          [827, 65, 2],
          [667, 202, 0.6],
          [331, 180, 0.9],
          [382, 223, 0.8],
          [289, 153, 1.4],
        ].map(([x, y, s]) => (
          <use
            key={x}
            href="#spruce"
            transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'}
          />
        ))}
      </g>
      <g fill="#181952">
        <use href="#spruce" transform="translate(810 148) scale(1.6)" />
        <use href="#spruce" transform="translate(751 195) scale(1.2)" />
        <path d="M679 284q92-68 161-63v63Z" />
      </g>
      <path fill="url(#mist)" d="M0 0h840v284H0z" />
    </svg>
  );
}
