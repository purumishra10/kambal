import { useEffect, useRef, type ReactNode } from 'react';

export function ReliefDialog({title,onClose,children}:{title:string;onClose:()=>void;children:ReactNode}) {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const modal=ref.current!;
    modal.showModal();
    return ()=>modal.close();
  },[]);
  return <dialog className="relief-dialog" ref={ref} aria-label={title} onCancel={onClose}
    onClick={e=>{if(e.target===ref.current) onClose();}}>
    <div>
      <header><h2 className="font-display">{title}</h2>
        <button aria-label="Close dialog" onClick={onClose}>×</button>
      </header>
      {children}
    </div>
  </dialog>;
}
