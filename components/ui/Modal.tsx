'use client';
import React,{useEffect,useRef,useId,ReactNode} from 'react';
import {X} from 'lucide-react';
export interface ModalProps {isOpen:boolean;onClose:()=>void;title:string;description?:string;children:ReactNode}
export function Modal({isOpen,onClose,title,description,children}:ModalProps){
 const ref=useRef<HTMLDialogElement>(null), titleId=useId(), descId=useId();
 useEffect(()=>{const dialog=ref.current;if(!dialog)return;if(isOpen&&!dialog.open)dialog.showModal();if(!isOpen&&dialog.open)dialog.close()},[isOpen]);
 return <dialog ref={ref} aria-labelledby={titleId} aria-describedby={description?descId:undefined} onClose={onClose} onCancel={onClose}
 className="orion-panel fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-xl max-h-[85dvh] overflow-y-auto p-5 sm:p-6 text-[var(--ink)] backdrop:bg-black/60">
 <div className="flex items-start justify-between gap-3 pb-4 mb-4 border-b border-[var(--line)]">
  <div><h3 id={titleId} className="text-lg font-semibold">{title}</h3>{description&&<p id={descId} className="mt-1 text-sm text-[var(--ink-muted)]">{description}</p>}</div>
  <button type="button" className="orion-icon-button" aria-label="Close dialog" onClick={onClose}><X size={20}/></button>
 </div>{children}</dialog>
}
