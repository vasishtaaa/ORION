'use client';
import {BrandMark} from '@/components/ui/BrandMark';
import {useEffect,useRef,useState} from 'react';
import {usePathname} from 'next/navigation';

/** Real boot presentation, never delays ready content. Route enters are
 * lightweight and do not remount page trees or block navigation. */
export function OrionMotion(){
 const [booted,setBooted]=useState(false);
 const pathname=usePathname();
 const previous=useRef<string|null>(null);
 useEffect(()=>{setBooted(true)},[]);
 useEffect(()=>{
  const prior=previous.current;previous.current=pathname;
  if(prior===null||prior===pathname||window.matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  let main:HTMLElement|null=null,timer:ReturnType<typeof setTimeout>|undefined;
  const frame=requestAnimationFrame(()=>{
    main=document.querySelector<HTMLElement>('main#main-content');
    if(main){main.dataset.orionEnter='true';timer=setTimeout(()=>{if(main)delete main.dataset.orionEnter},220);}
  });
  return()=>{cancelAnimationFrame(frame);if(timer)clearTimeout(timer);if(main)delete main.dataset.orionEnter;};
 },[pathname]);
 return !booted?<div className="orion-boot" data-orion-boot role="status" aria-label="ORION is starting"><div className="orion-boot-card"><BrandMark className="orion-boot-mark"/><span className="orion-boot-name">ORION</span><span className="orion-boot-caption">Opening your workspace</span><span className="orion-boot-track"><span/></span></div></div>:null;
}