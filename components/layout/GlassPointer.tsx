'use client';
import {useEffect} from 'react';
export function GlassPointer(){
 useEffect(()=>{
  const root=document.documentElement;
  if(CSS.supports('backdrop-filter','url("#x")')&&/(Chrome|Chromium|Edg)\//.test(navigator.userAgent)&&!/(CriOS|FxiOS)\//.test(navigator.userAgent))root.dataset.orionSvgGlass='true';
  const media=window.matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  let target:HTMLElement|null=null,frame=0;
  const reset=()=>{if(target){target.style.removeProperty('--glass-x');target.style.removeProperty('--glass-y');target=null;}};
  const move=(e:PointerEvent)=>{if(!media.matches)return;if(document.querySelector('.orion-refractive-header[data-scrolling=true]')){reset();return;}const node=((e.target as Element)?.closest?.('[data-glass],.orion-panel,.orion-liquid-panel,.orion-icon-button,.orion-secondary,.orion-dialog') as HTMLElement|null)??null;if(!node){reset();return;}if(node!==target){reset();target=node;}if(frame)cancelAnimationFrame(frame);const x=e.clientX,y=e.clientY;frame=requestAnimationFrame(()=>{if(!target)return;const r=target.getBoundingClientRect();target.style.setProperty('--glass-x',((x-r.left)/Math.max(1,r.width)*100)+'%');target.style.setProperty('--glass-y',((y-r.top)/Math.max(1,r.height)*100)+'%');});};
  document.addEventListener('pointermove',move,{passive:true});document.addEventListener('pointerleave',reset);media.addEventListener('change',reset);
  return()=>{delete root.dataset.orionSvgGlass;cancelAnimationFrame(frame);reset();document.removeEventListener('pointermove',move);document.removeEventListener('pointerleave',reset);media.removeEventListener('change',reset);};
 },[]);
 // All cards use the same normalized rim texture, rendered only for the
 // hero or active surface when idle. It does not filter chart/text pixels.
 return <svg className="orion-lens-defs" aria-hidden="true" width="0" height="0" xmlns="http://www.w3.org/2000/svg"><defs><filter id="orion-surface-optics" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB"><feImage href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABACAIAAABqVuVZAAACM0lEQVR42u3bL7LCMBAG8G/fBJFyCO6AxWKxaGxvwS2wHWRtbW1t7/BkT7FPtGmT/oGqJ5JvJ8MEJobf7CbpTFeezyc2onvBCixwQJxxACxgFV2+ucYsf2oLWEEmsEeIQBBtaD8UpzcyhVW0j29ATYnsCBEMMBHz+E6AKlRxKdHct4HqClkGkWkgDZ9epx/XCvVtDaiqFzoSfwIppvQZx61GdQ2BymZDJ4EkUl0xujcoLw6oaHHMwrLyJinUmLod2y+3R4viDANAbJA7gimDok8i1bDKwlQaMkiyAWXUGYxSyiCdfTo48+pwtIBzSeh0/3Deu3newQz1Bbf1uLKS2UYfa0h4lvk5BajCwK7ki4R3hFiN/LuebuSU+fqg1RtJjKmz5yZs9udhmvEDBoEIRCACEYhABCIQg0AEIhCBCEQgAhGIQSACEYhABCIQgQhEIBIQiEAEIhCBCEQgAjEIRCAC/Xuk/Zar7gE6fFkXa2fdrnfkpX/TXueiqlPqRNx3qOE/nQrFmxi1QfvGOFckFDLWivsytjyZvMP75GjUyyPdW6Wx8AyfY7scgNcvDADNwoZEHwtJdPvM2+W85ksDYKiyEGhsM4s+e0Sms2gd6NGivHh9iL1OSiU2bD0S6BSNdw+6N6iuYbumxp8+/vkl4SjrxUXxVqO+LYzSOb+8UVUbN+lrheYebEYplNhs66nLj48alxLtw7tiJnPM9zpNseNZ7OwWdbnX5xrrEQaI4Pe1ueYPd6gOJUeCw3sAAAAASUVORK5CYII=" x="0%" y="0%" width="100%" height="100%" preserveAspectRatio="none" result="surfaceMap"/><feDisplacementMap in="SourceGraphic" in2="surfaceMap" scale="26" xChannelSelector="R" yChannelSelector="G"/></filter></defs></svg>;
}