'use client';
import {BootSequence} from './BootSequence';
import {useEffect,useRef,useState} from 'react';
import {usePathname} from 'next/navigation';

/** A single cinematic intro on full entry or refresh; subsequent
 * in-tab route navigation is immediate. Tap or Escape skips the intro. */
export function OrionMotion(){
 const [booted,setBooted]=useState(false);
 const bootRef=useRef<HTMLDivElement>(null);
 const dismiss=()=>setBooted(true);
 const pathname=usePathname();
 const previous=useRef<string|null>(null);
 useEffect(()=>{
  const reduced=window.matchMedia('(prefers-reduced-motion:reduce)');
  const navigation=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined;
  let seen=false;try{seen=sessionStorage.getItem('orion-cinema-seen')==='1';sessionStorage.setItem('orion-cinema-seen','1')}catch{}
  if(reduced.matches||(seen&&navigation?.type!=='reload')){setBooted(true);return;}
  const stage=bootRef.current?.querySelector<SVGSVGElement>('[data-orion-boot-sequence]');
  const elapsed=stage?.getCurrentTime?.()??0;
  let hide:ReturnType<typeof setTimeout>|undefined;
  const finish=()=>{if(bootRef.current)bootRef.current.dataset.cinemaExit='true';hide=setTimeout(()=>setBooted(true),180);};
  const timer=setTimeout(finish,Math.max(0,2470-elapsed*1000));
  const skip=(e:KeyboardEvent)=>{if(e.key==='Escape'||e.key==='Tab'){setBooted(true)}};
  const onMotion=()=>{if(reduced.matches)setBooted(true)};
  window.addEventListener('keydown',skip);reduced.addEventListener('change',onMotion);
  return()=>{clearTimeout(timer);if(hide)clearTimeout(hide);window.removeEventListener('keydown',skip);reduced.removeEventListener('change',onMotion)};
 },[]);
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
 return !booted?<div ref={bootRef} className="orion-boot orion-cinema-boot" data-orion-boot role="status" aria-label="ORION is starting"><BootSequence/><button className="orion-cinema-skip" type="button" aria-label="Skip opening animation" onClick={dismiss}/></div>:null;
}