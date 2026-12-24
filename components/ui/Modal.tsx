'use client';
import React,{useEffect,useRef,useId,ReactNode} from 'react';
import {X} from 'lucide-react';
import {LiquidLens} from '@/components/ui/LiquidLens';
export interface ModalProps {isOpen:boolean;onClose:()=>void;title:string;description?:string;children:ReactNode;closeLabel?:string}
export function Modal({isOpen,onClose,title,description,children,closeLabel='Close dialog'}:ModalProps){
 const ref=useRef<HTMLDialogElement>(null),titleId=useId(),descId=useId();
 useEffect(()=>{
  const dialog=ref.current;if(!dialog)return;
  if(isOpen&&!dialog.open)dialog.showModal();
  if(!isOpen&&dialog.open)dialog.close();
 },[isOpen]);
 return <dialog ref={ref} aria-labelledby={titleId} aria-describedby={description?descId:undefined}
  onClose={onClose} onCancel={e=>{e.preventDefault();onClose()}}
  onClick={e=>{if(e.target===e.currentTarget)onClose()}} className="orion-dialog orion-real-overlay">
  <LiquidLens/>
  <div className="orion-dialog-header">
   <div className="orion-dialog-heading"><h2 id={titleId} className="text-lg font-semibold">{title}</h2>{description&&<p id={descId} className="mt-1 text-sm text-[var(--ink-muted)]">{description}</p>}</div>
   <button type="button" className="orion-close-button" aria-label={closeLabel} onClick={onClose}><X size={18} aria-hidden="true"/> Close</button>
  </div>
  <div className="orion-dialog-body">{children}</div>
 </dialog>
}
