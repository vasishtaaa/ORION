import React from 'react';

/** A finite SVG film: incoming glass drops, one continuous graph stroke,
 * then a recognizable Orion star map and a clean wordmark reveal. */
export function BootSequence(){
 const liquid='M154 129 C122 122 124 89 158 74 C192 58 205 79 236 77 C266 75 295 54 326 78 C352 101 355 124 327 143 C299 161 263 145 236 148 C209 151 187 151 173 143 C163 138 158 133 154 129';
 const trade='M46 151 C78 151 88 118 115 118 C140 118 157 137 181 137 C208 137 221 88 243 88 C275 88 280 111 309 111 C329 111 345 77 364 77 C389 77 397 48 419 48 C430 48 438 40 450 34';
 const stars='M201 49 C222 51 244 53 265 55 C261 68 255 80 250 92 C245 95 240 98 235 101 C231 105 226 107 221 110 C215 123 211 137 203 151 C226 150 249 149 273 147 C266 128 258 110 250 92';
 return <svg viewBox="0 0 480 250" width="480" height="250" aria-hidden="true" focusable="false" data-orion-boot-sequence>
  <defs>
   <linearGradient id="cinema-glass" x1=".1" y1="0" x2=".85" y2="1"><stop stopColor="#efffff" stopOpacity=".72"/><stop offset=".29" stopColor="#b8ffe7" stopOpacity=".13"/><stop offset=".66" stopColor="#063d39" stopOpacity=".31"/><stop offset="1" stopColor="#a4ffe4" stopOpacity=".57"/></linearGradient>
   <linearGradient id="cinema-rim" x1="0" y1="0" x2="1" y2=".8"><stop stopColor="#f7ffff"/><stop offset=".39" stopColor="#a9ffe6" stopOpacity=".72"/><stop offset=".74" stopColor="#00ff87"/><stop offset="1" stopColor="#d1ffe9"/></linearGradient>
   <radialGradient id="cinema-shimmer" cx=".25" cy=".22" r=".8"><stop stopColor="#ecfffa" stopOpacity=".45"/><stop offset=".45" stopColor="#63f0bb" stopOpacity=".06"/><stop offset="1" stopColor="#092b27" stopOpacity=".1"/></radialGradient>
   <filter id="cinema-refraction" x="-18%" y="-18%" width="136%" height="136%" colorInterpolationFilters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".013 .028" numOctaves="1" seed="9" result="noise"/><feDisplacementMap in="SourceGraphic" in2="noise" scale="14" xChannelSelector="R" yChannelSelector="G"/></filter>
   <pattern id="cinema-grid" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" stroke="#a6e9d1" strokeOpacity=".17" fill="none" strokeWidth=".65"/></pattern>
   <clipPath id="cinema-liquid-clip"><path d={liquid}/></clipPath>
   <clipPath id="cinema-drop-clip"><path d="M-40 -6C-39-27-13-40 5-37C25-35 44-17 39 3C35 23 17 35-2 35C-26 34-44 16-40-6Z"/></clipPath>
   <g id="cinema-drop"><path d="M-40 -6C-39-27-13-40 5-37C25-35 44-17 39 3C35 23 17 35-2 35C-26 34-44 16-40-6Z" fill="url(#cinema-glass)" stroke="url(#cinema-rim)" strokeWidth="1.7"/><g clipPath="url(#cinema-drop-clip)"><rect x="-47" y="-42" width="94" height="84" fill="url(#cinema-shimmer)"/><path d="M-55 3Q-8-47 53 9M-52 13Q3 55 50-10" fill="none" stroke="#d2fff1" strokeOpacity=".65" strokeWidth="4" filter="url(#cinema-refraction)"/><path d="M-28-14Q-12-30 13-24" stroke="#f7ffff" strokeOpacity=".95" strokeWidth="2.3" fill="none" strokeLinecap="round"/></g></g>
   <path id="cinema-star" d="M0-7L2.2-2.2L7 0L2.2 2.2L0 7L-2.2 2.2L-7 0L-2.2-2.2Z"/>
  </defs>
  <g data-boot-phase="drops">
   <g opacity="0"><use href="#cinema-drop"/><animateTransform attributeName="transform" type="translate" values="-160 155;-5 139;137 112;235 111" keyTimes="0;.34;.74;1" dur=".62s" calcMode="spline" keySplines=".2 .65 .35 1;.25 .78 .4 1;.25 .8 .35 1" fill="freeze"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.12;.82;1" dur=".72s" fill="freeze"/></g>
   <g opacity="0"><use href="#cinema-drop" transform="scale(.78) rotate(35)"/><animateTransform attributeName="transform" type="translate" values="640 24;489 43;345 89;245 109" keyTimes="0;.34;.74;1" begin=".08s" dur=".58s" calcMode="spline" keySplines=".2 .65 .35 1;.25 .78 .4 1;.25 .8 .35 1" fill="freeze"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.12;.79;1" begin=".08s" dur=".67s" fill="freeze"/></g>
   <g opacity="0"><use href="#cinema-drop" transform="scale(.60) rotate(-26)"/><animateTransform attributeName="transform" type="translate" values="238 -145;218 -25;214 53;235 106" keyTimes="0;.36;.74;1" begin=".14s" dur=".53s" calcMode="spline" keySplines=".2 .65 .35 1;.25 .78 .4 1;.25 .8 .35 1" fill="freeze"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.13;.78;1" begin=".14s" dur=".61s" fill="freeze"/></g>
  </g>
  <g opacity="0"><rect x="30" y="25" width="430" height="165" rx="8" fill="url(#cinema-grid)"/><animate attributeName="opacity" values="0;.72;.72;0" keyTimes="0;.25;.73;1" begin=".5s" dur="1.22s" fill="freeze"/></g>
  <g data-boot-phase="liquid" opacity="0">
   <path d={liquid} fill="url(#cinema-glass)" stroke="url(#cinema-rim)" strokeWidth="2.5"/>
   <g clipPath="url(#cinema-liquid-clip)"><rect x="120" y="48" width="235" height="129" fill="url(#cinema-shimmer)"/><g filter="url(#cinema-refraction)"><rect x="120" y="48" width="235" height="129" fill="url(#cinema-grid)"/><path d="M118 120Q229 25 360 109M120 135Q233 192 353 78" fill="none" stroke="#bfffe9" strokeWidth="5" strokeOpacity=".66"/></g><path d="M158 93Q188 69 236 82" stroke="#f1ffff" strokeWidth="3.2" strokeLinecap="round" fill="none"/></g>
   <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.26;.58;1" begin=".47s" dur=".51s" fill="freeze"/>
  </g>
  <path data-boot-phase="chart" d={liquid} opacity="0" fill="none" stroke="url(#cinema-rim)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
   <animate attributeName="opacity" from="0" to="1" begin=".70s" dur=".13s" fill="freeze"/>
   <animate attributeName="d" values={liquid+';'+trade} begin=".74s" dur=".44s" calcMode="spline" keySplines=".28 .08 .25 1" fill="freeze"/>
   <animate attributeName="d" values={trade+';'+stars} begin="1.28s" dur=".47s" calcMode="spline" keySplines=".4 .05 .2 1" fill="freeze"/>
   <animate attributeName="stroke-width" values="3.2;1.4" begin="1.28s" dur=".47s" fill="freeze"/>
   <animate attributeName="opacity" from="1" to=".55" begin="1.77s" dur=".17s" fill="freeze"/>
  </path>
  <g data-boot-phase="constellation" opacity="0" color="var(--accent)">
   <path d="M221 110L201 49" stroke="currentColor" strokeWidth="1.3" opacity=".64"/>
   <g fill="currentColor"><use href="#cinema-star" transform="translate(201 49) scale(.61)"/><use href="#cinema-star" transform="translate(265 55) scale(.55)"/><use href="#cinema-star" transform="translate(250 92) scale(.66)"/><use href="#cinema-star" transform="translate(235 101) scale(.92)"/><use href="#cinema-star" transform="translate(221 110) scale(.64)"/><use href="#cinema-star" transform="translate(203 151) scale(.65)"/><use href="#cinema-star" transform="translate(273 147) scale(.77)"/></g>
   <path d="M164 135A78 78 0 0 1 266 28M311 69A78 78 0 0 1 210 177" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" pathLength="100" strokeDasharray="100" strokeDashoffset="100" opacity=".76"><animate attributeName="stroke-dashoffset" from="100" to="0" begin="1.62s" dur=".4s" fill="freeze"/></path>
   <animate attributeName="opacity" from="0" to="1" begin="1.57s" dur=".37s" fill="freeze"/>
  </g>
  <g data-boot-phase="title" opacity="0" transform="translate(0 6)">
   <text x="240" y="211" textAnchor="middle" fill="var(--ink)" fontSize="32" fontWeight="700" letterSpacing="9" fontFamily="var(--font-sans)">ORION</text>
   <animate attributeName="opacity" from="0" to="1" begin="1.93s" dur=".30s" fill="freeze"/>
   <animateTransform attributeName="transform" type="translate" values="0 6;0 0" begin="1.93s" dur=".30s" calcMode="spline" keySplines=".2 .8 .2 1" fill="freeze"/>
  </g>
 </svg>;
}
