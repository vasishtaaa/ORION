'use client';
import {useEffect,useId,useRef,useState} from 'react';

/** A rounded glass lens. The displacement texture encodes the local surface
 * normal near the curved rim, bending the real backdrop rather than tinting it.
 * Chromium supports SVG backdrop filters. Other engines get optical blur/rims.
 */
function roundedDistance(x:number,y:number,w:number,h:number,r:number){
 const a=Math.abs(x-w/2)-(w/2-r),b=Math.abs(y-h/2)-(h/2-r);
 return Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(Math.max(a,b),0)-r;
}
const mapCache=new Map<string,string>();
function makeMap(w:number,h:number,r:number){
 const c=document.createElement('canvas');
 // Bound the map to 480×240. It is regenerated only after a settled resize.
 c.width=Math.max(32,Math.min(320,Math.round(w/3)));
 c.height=Math.max(24,Math.min(160,Math.round(h/3)));
 const ctx=c.getContext('2d');if(!ctx)return null;
 const image=ctx.createImageData(c.width,c.height);
 const edge=Math.max(8,Math.min(32,r*.92,h*.25));
 for(let j=0;j<c.height;j++)for(let i=0;i<c.width;i++){
  const x=(i+.5)*w/c.width,y=(j+.5)*h/c.height,idx=(j*c.width+i)*4;
  const depth=-roundedDistance(x,y,w,h,r);
  // Ramp from a strong rim to an undistorted, neutral centre.
  const amp=depth>=0&&depth<edge ? .47*Math.pow(1-depth/edge,1.35) : 0;
  const nx=roundedDistance(x+.6,y,w,h,r)-roundedDistance(x-.6,y,w,h,r);
  const ny=roundedDistance(x,y+.6,w,h,r)-roundedDistance(x,y-.6,w,h,r);
  const len=Math.hypot(nx,ny)||1;
  image.data[idx]=Math.round(128+255*amp*nx/len);
  image.data[idx+1]=Math.round(128+255*amp*ny/len);
  image.data[idx+2]=128;image.data[idx+3]=255;
 }
 ctx.putImageData(image,0,0);return c.toDataURL('image/png');
}
export function LiquidLens({className=''}:{className?:string}){
 const id='orion-lens-'+useId().replace(/[^a-zA-Z0-9_-]/g,'');
 const ref=useRef<HTMLSpanElement>(null);
 const [map,setMap]=useState<{uri:string;w:number;h:number;key:string}|null>(null);
 useEffect(()=>{
  const lens=ref.current;if(!lens||!CSS.supports('backdrop-filter','url("#x")')||!/(Chrome|Chromium|Edg)\//.test(navigator.userAgent)||/(CriOS|FxiOS)\//.test(navigator.userAgent))return;
  const header=lens.closest<HTMLElement>('.orion-refractive-header');
  let timer:ReturnType<typeof setTimeout>|undefined,last='';
  const update=()=>{
    if(timer)clearTimeout(timer);
    if(header?.dataset.scrolling==='true')return;
    timer=setTimeout(()=>{
      if(header?.dataset.scrolling==='true')return;
      const w=Math.round(lens.clientWidth),h=Math.round(lens.clientHeight);if(w<32||h<24)return;
      const rawRadius=parseFloat(getComputedStyle(lens).borderTopLeftRadius);
      const r=Math.min(w/2,h/2,Number.isFinite(rawRadius)?rawRadius:28);
      const cw=Math.max(32,Math.round(w/32)*32),ch=Math.max(24,Math.round(h/8)*8),cr=Math.min(cw/2,ch/2,Math.round(r/4)*4);
      const key=cw+':'+ch+':'+cr;const actual=w+':'+h+':'+key;if(last===actual)return;last=actual;
      let uri=mapCache.get(key);
      if(!uri){uri=makeMap(cw,ch,cr)??undefined;if(uri){mapCache.set(key,uri);if(mapCache.size>12)mapCache.delete(mapCache.keys().next().value!);}}
      if(uri)setMap({uri,w,h,key});
    },100);
  };
  const observer=new ResizeObserver(update);observer.observe(lens);update();
  window.addEventListener('orion-lens-settled',update);
  return()=>{observer.disconnect();window.removeEventListener('orion-lens-settled',update);if(timer)clearTimeout(timer)};
 },[]);
 const filter=map?`url("#${id}") blur(1.3px) saturate(1.34)`:undefined;
 return <span ref={ref} aria-hidden="true" className={'orion-real-lens '+className} data-refraction={map?'svg':'blur'} data-map-key={map?.key} data-lens-filter={filter} style={filter?{backdropFilter:filter}:undefined}>
  {map&&<svg className="orion-lens-defs" aria-hidden="true" width="0" height="0" xmlns="http://www.w3.org/2000/svg"><defs><filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
    <feImage href={map.uri} x="0" y="0" width={map.w} height={map.h} preserveAspectRatio="none" result="rimMap"/>
    <feDisplacementMap in="SourceGraphic" in2="rimMap" scale="43" xChannelSelector="R" yChannelSelector="G"/>
  </filter></defs></svg>}
 </span>;
}