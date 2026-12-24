import React from 'react';
/** ORION's three belt stars and two orbital arcs. Scalable, original geometry. */
export function BrandMark({className=''}:{className?:string}){
 return <svg viewBox="0 0 64 64" className={'orion-brand-mark '+className} aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><path d="M12.08 43.5A23 23 0 0 1 43.5 12.08M51.92 20.5A23 23 0 0 1 20.5 51.92" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round"/><path d="M17 43L47 21" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" opacity=".56"/><path d="M21 34.5L23 38L26.5 40L23 42L21 45.5L19 42L15.5 40L19 38Z M32 24L34.6 29.4L40 32L34.6 34.6L32 40L29.4 34.6L24 32L29.4 29.4Z M43 18.5L45 22L48.5 24L45 26L43 29.5L41 26L37.5 24L41 22Z" fill="currentColor"/></svg>;
}
