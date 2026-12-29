'use client';

import {useEffect,useRef} from 'react';
import {usePathname} from 'next/navigation';


export function OrionMotion(){

 const pathname=usePathname();
 const previous=useRef<string|null>(null);

 useEffect(()=>{
  const prior=previous.current;previous.current=pathname;
  if(prior===null||prior===pathname||window.matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  let main:HTMLElement|null=null,timer:ReturnType<typeof setTimeout>|undefined;
  const frame=requestAnimationFrame(()=>{
    main=document.querySelector<HTMLElement>('main#main-content');
    if(main){main.dataset.orionEnter='true';timer=setTimeout(()=>{if(main)delete main.dataset.orionEnter},320);}
  });
  return()=>{cancelAnimationFrame(frame);if(timer)clearTimeout(timer);if(main)delete main.dataset.orionEnter;};
 },[pathname]);
 return null;
}
