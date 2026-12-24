import React from 'react';
export function QuoteDisclosure({source,updatedAt,status}:{source?:'demo'|'engine';updatedAt?:number|null;status?:'connecting'|'connected'|'disconnected'}){
 const engine=source==='engine'&&status==='connected';
 return <p className="orion-data-disclosure"><strong>{engine?'Connected engine.':'Simulated data.'}</strong> {engine?'Feed provenance depends on your configured engine.':'Synthetic quotes and paper trading only.'} {updatedAt&&<span data-testid="quote-frame" data-frame={updatedAt}>· Updated {new Date(updatedAt).toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour12:false})} IST</span>}</p>;
}