import React from 'react';

/** A single finite, local SVG sequence. No canvas, remote assets, JS timers,
 * or waiting for the animation to finish before the app can open. */
export function BootSequence(){
 const glass = 'M83 93 C65 82 67 57 86 43 C104 27 127 35 146 39 C167 44 183 37 200 49 C218 62 221 82 204 97 C184 115 162 105 146 106 C122 108 98 111 83 93';
 const chart = 'M32 97 C47 97 54 74 72 74 C89 74 95 91 108 91 C124 91 136 51 148 51 C163 51 169 71 183 71 C199 71 205 43 218 43 C231 43 239 24 256 24';
 const belt = 'M123 27 C136 28 149 29 163 31 C160 39 156 47 152 56 C149 58 147 60 144 61 C141 63 138 64 135 66 C130 74 125 81 120 89 C137 88 153 88 169 88 C163 77 157 67 152 56';
 return <svg viewBox="0 0 288 136" width="288" height="136" style={{width:'min(72vw, 288px)',height:'auto',overflow:'visible'}} aria-hidden="true" focusable="false" data-orion-boot-sequence>
  <defs>
   <linearGradient id="boot-surface" x1="0" y1="0" x2=".8" y2="1" gradientUnits="objectBoundingBox">
    <stop stopColor="#e9ffff" stopOpacity=".46"/><stop offset=".34" stopColor="#94fdda" stopOpacity=".15"/><stop offset=".72" stopColor="#06392b" stopOpacity=".40"/><stop offset="1" stopColor="#9dffe1" stopOpacity=".55"/>
   </linearGradient>
   <linearGradient id="boot-rim" x1="0" y1="0" x2="1" y2=".85" gradientUnits="objectBoundingBox">
    <stop stopColor="#f4ffff"/><stop offset=".3" stopColor="#b0fff0" stopOpacity=".42"/><stop offset=".7" stopColor="#00ff87"/><stop offset="1" stopColor="#d3fff1"/>
   </linearGradient>
   <pattern id="boot-grid" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" fill="none" stroke="currentColor" strokeOpacity=".18" strokeWidth=".8"/></pattern>
   <clipPath id="boot-liquid-clip"><path d={glass}/></clipPath>
   <filter id="boot-optics" x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency=".011 .024" numOctaves="1" seed="5" result="map"/>
    <feDisplacementMap in="SourceGraphic" in2="map" scale="15" xChannelSelector="R" yChannelSelector="G"/>
   </filter>
  </defs>
  <g color="var(--accent)" opacity="0">
   <rect x="19" y="13" width="250" height="112" rx="6" fill="url(#boot-grid)"/>
   <animate attributeName="opacity" values="0;.9;.9;0" keyTimes="0;.12;.60;1" dur="1.15s" begin=".05s" fill="freeze"/>
  </g>
  <g data-boot-phase="glass">
   <g clipPath="url(#boot-liquid-clip)">
    <rect x="54" y="19" width="181" height="105" fill="url(#boot-surface)"/>
    <g filter="url(#boot-optics)" color="#c7fff0"><rect x="50" y="12" width="190" height="115" fill="url(#boot-grid)"/><path d="M51 91 Q115 13 230 70" fill="none" stroke="#caffec" strokeOpacity=".72" strokeWidth="7"/><path d="M52 74 Q155 139 236 35" fill="none" stroke="#00ff87" strokeOpacity=".5" strokeWidth="3"/></g>
    <path d="M84 61 Q120 38 161 49" fill="none" stroke="#f3ffff" strokeOpacity=".86" strokeWidth="3" strokeLinecap="round"/>
    <path d="M144 101 Q180 110 203 91" fill="none" stroke="#bcfbe8" strokeOpacity=".55" strokeWidth="2.2" strokeLinecap="round"/>
   </g>
   <animate attributeName="opacity" values="1;1;0" keyTimes="0;.45;1" begin=".34s" dur=".32s" fill="freeze"/>
  </g>
  <path data-boot-phase="chart" d={glass} fill="none" stroke="url(#boot-rim)" strokeWidth="2.9" strokeLinecap="round" strokeLinejoin="round">
   <animate attributeName="d" values={glass+';'+chart} begin=".43s" dur=".45s" calcMode="spline" keySplines=".35 .08 .2 1" fill="freeze"/>
   <animate attributeName="d" values={chart+';'+belt} begin="1.02s" dur=".47s" calcMode="spline" keySplines=".4 0 .2 1" fill="freeze"/>
   <animate attributeName="stroke-width" values="2.9;2.9;1.2" begin="1.02s" dur=".47s" fill="freeze"/>
   <animate attributeName="opacity" from="1" to="0" begin="1.42s" dur=".24s" fill="freeze"/>
  </path>
  <g data-boot-phase="constellation" transform="translate(94 8) scale(1.56)" color="var(--accent)" opacity="0">
   <path d="M12.08 43.5A23 23 0 0 1 43.5 12.08M51.92 20.5A23 23 0 0 1 20.5 51.92" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" pathLength="100" strokeDasharray="100" strokeDashoffset="100">
    <animate attributeName="stroke-dashoffset" from="100" to="0" begin="1.38s" dur=".43s" fill="freeze"/>
   </path>
   <path d="M19 12L44 15L37 31L32 34L26 37L17 52L48 51L37 31M26 37L19 12" stroke="currentColor" strokeWidth="1.1" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity=".7"/><g fill="currentColor"><circle cx="19" cy="12" r="2.3"/><circle cx="44" cy="15" r="2"/><circle cx="17" cy="52" r="2.1"/><circle cx="48" cy="51" r="2.5"/></g>
   <path d="M21 34.5L23 38L26.5 40L23 42L21 45.5L19 42L15.5 40L19 38Z M32 24L34.6 29.4L40 32L34.6 34.6L32 40L29.4 34.6L24 32L29.4 29.4Z M43 18.5L45 22L48.5 24L45 26L43 29.5L41 26L37.5 24L41 22Z" fill="currentColor"/>
   <animate attributeName="opacity" from="0" to="1" begin="1.31s" dur=".3s" fill="freeze"/>
  </g>
 </svg>;
}
