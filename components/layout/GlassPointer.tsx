'use client';
import {useEffect} from 'react';
export function GlassPointer(){
 useEffect(()=>{
  const media=window.matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  let target:HTMLElement|null=null,frame=0;
  const reset=()=>{if(target){target.style.removeProperty('--glass-x');target.style.removeProperty('--glass-y');target=null;}};
  const move=(e:PointerEvent)=>{if(!media.matches)return;if(document.querySelector('.orion-refractive-header[data-scrolling=true]')){reset();return;}const node=((e.target as Element)?.closest?.('[data-glass],.orion-panel,.orion-liquid-panel,.orion-icon-button,.orion-secondary,.orion-dialog') as HTMLElement|null)??null;if(!node){reset();return;}if(node!==target){reset();target=node;}if(frame)cancelAnimationFrame(frame);const x=e.clientX,y=e.clientY;frame=requestAnimationFrame(()=>{if(!target)return;const r=target.getBoundingClientRect();target.style.setProperty('--glass-x',((x-r.left)/Math.max(1,r.width)*100)+'%');target.style.setProperty('--glass-y',((y-r.top)/Math.max(1,r.height)*100)+'%');});};
  document.addEventListener('pointermove',move,{passive:true});document.addEventListener('pointerleave',reset);media.addEventListener('change',reset);
  return()=>{cancelAnimationFrame(frame);reset();document.removeEventListener('pointermove',move);document.removeEventListener('pointerleave',reset);media.removeEventListener('change',reset);};
 },[]);
 return null;
}