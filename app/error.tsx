'use client';
import {BrandMark} from '@/components/ui/BrandMark';
import Link from 'next/link';
export default function ErrorPage({reset}:{error:Error & {digest?:string};reset:()=>void}){
 return <main id="main-content" className="orion-route-error"><BrandMark className="orion-boot-mark"/><h1>Unable to open this workspace.</h1><p>This page didn&apos;t load correctly. Your saved paper portfolio remains in this browser.</p><div className="flex flex-wrap gap-3 justify-center"><button type="button" className="orion-primary" onClick={()=>reset()}>Try again</button><Link className="orion-secondary" href="/">Return home</Link></div></main>;
}