import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { OrionReveal } from '@/components/layout/OrionReveal';
import './entrance.css';

export default function LandingPage() {
  return (
    <>
      <OrionReveal />
      <main id="main-content" className="orion-front">
        <div className="orion-lens" aria-hidden="true"><i /></div>
        <div className="orion-invite">
          <h1>ORION</h1>
          <p>Read the market. Trade the idea.</p>
          <Link href="/terminal" prefetch={false}>Enter ORION <ArrowUpRight size={18} /></Link>
        </div>
      </main>
    </>
  );
}
