import {BrandMark} from '@/components/ui/BrandMark';
export default function Loading(){
 return <main id="main-content" className="orion-route-loading" aria-busy="true" aria-label="Loading ORION page"><div className="orion-loading-heading"><BrandMark className="orion-boot-mark"/><div><h1>Opening workspace</h1><p>Loading this page…</p></div></div><div className="orion-loading-grid" aria-hidden="true"><div/><div/><div/></div><div className="orion-loading-skeleton" aria-hidden="true"><div/><div/><div/><div/><div/></div></main>;
}