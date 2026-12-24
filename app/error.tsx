'use client';
import Link from 'next/link';
export default function ErrorPage({reset}:{error:Error & {digest?:string};reset:()=>void}){
 return <main id="main-content" className="orion-route-error"><span className="orion-brand orion-boot-mark">O</span><h1>Unable to open this workspace.</h1><p>This page didn't load correctly. Your saved paper portfolio remains in this browser.</p><div className="flex flex-wrap gap-3 justify-center"><button type="button" className="orion-primary" onClick={()=>reset()}>Try again</button><Link className="orion-secondary" href="/">Return home</Link></div></main>;
}