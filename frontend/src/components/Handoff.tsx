import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cityOf, formatCategoryQty, type Bundle } from '@blanket-run/shared';

import { api, getErrorMessage } from '../api';
import { ReliefDialog } from './ReliefDialog';
import { useToast } from '../context/ToastContext';

const QRCodeSVG=lazy(()=>import('qrcode.react').then(m=>({default:m.QRCodeSVG})));

type Stage='pickup'|'receipt';
type Props={bundle:Bundle;stage:Stage;scan?:boolean};
export function Handoff(props:Props) {
  const [open,setOpen]=useState(false);
  const title=(props.scan?'Scan ':'Show ')+props.stage+' QR';
  return <>
    <button className="relief-chip" type="button" onClick={()=>setOpen(true)}>{title}</button>
    {open&&<ReliefDialog title={title} onClose={()=>setOpen(false)}>
      <p><strong>{formatCategoryQty(props.bundle.category,props.bundle.qty)}</strong> · {props.bundle.claimedByName} · {cityOf(props.bundle)}</p>
      {props.scan?<Scan {...props} close={()=>setOpen(false)}/>:<Pass {...props}/>}
    </ReliefDialog>}
  </>;
}

function Pass({bundle,stage}:Props) {
  const pass=useQuery({queryKey:['handoff',bundle.bundleId,stage,bundle.updatedAt],queryFn:()=>api.pass(bundle.bundleId,stage),
    retry:false,gcTime:0,staleTime:Infinity,refetchOnWindowFocus:false,refetchOnReconnect:false});
  const [now,setNow]=useState(Date.now);
  const [copy,setCopy]=useState('Copy code');
  useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),1000);return ()=>clearInterval(id);},[]);
  const seconds=Math.ceil(((pass.data?.expiresAt??0)-now)/1000);
  if(pass.isPending)return <p>Creating single-use code…</p>;
  if(pass.error||!pass.data||seconds<=0)return <div>{pass.error?getErrorMessage(pass.error):'Code expired.'}
    <button className="relief-chip" onClick={()=>void pass.refetch()}>Generate new code</button></div>;
  const code=pass.data.code;
  return <div className="pass-view">
    <p>{stage==='pickup'?'The assigned volunteer scans this from My Deliveries.':'The shelter coordinator scans this under Awaiting Confirmation.'}</p>
    <Suspense fallback={<p>Drawing code…</p>}><QRCodeSVG value={code} level="M" size={240} marginSize={4} title="Single-use handoff code"/></Suspense>
    <strong>Expires in {Math.floor(seconds/60)}m {seconds%60}s</strong>
    <code>{code}</code>
    <button className="relief-chip" onClick={()=>void navigator.clipboard?.writeText(code).then(()=>setCopy('Copied')).catch(()=>setCopy('Select the code above'))}>{copy}</button>
  </div>;
}

async function decode(source:CanvasImageSource,w:number,h:number) {
  const canvas=document.createElement('canvas');
  const scale=Math.min(1,960/Math.max(w,h));
  canvas.width=w*scale;
  canvas.height=h*scale;
  const ctx=canvas.getContext('2d')!;
  ctx.drawImage(source,0,0,canvas.width,canvas.height);
  const frame=ctx.getImageData(0,0,canvas.width,canvas.height);
  const {default:jsQR}=await import('jsqr');
  return jsQR(frame.data,frame.width,frame.height)?.data;
}

function Scan({bundle,stage,close}:Props&{close:()=>void}) {
  const [code,setCode]=useState('');
  const [camera,setCamera]=useState(false);
  const [error,setError]=useState('');
  const [qty,setQty]=useState(String(bundle.qty));
  const video=useRef<HTMLVideoElement>(null);
  const client=useQueryClient();
  const {showToast}=useToast();
  useEffect(()=>{
    if(!camera)return;
    let stopped=false, stream:MediaStream|undefined;
    const stop=()=>stream?.getTracks().forEach(t=>t.stop());
    async function start() {
      try {
        stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}});
        if(stopped){stop();return;}
        const el=video.current!;
        el.srcObject=stream;
        await el.play();
        while(!stopped) {
          if(el.videoWidth) {
            const value=await decode(el,el.videoWidth,el.videoHeight);
            if(value&&!stopped){setCode(value);setCamera(false);return;}
          }
          await new Promise(r=>setTimeout(r,250));
        }
      } catch {
        if(!stopped){setError('Camera unavailable. Use HTTPS or localhost, upload an image or paste the code.');setCamera(false);}
      }
    }
    void start();
    return ()=>{stopped=true;stop();};
  },[camera]);
  const confirm=useMutation({
    mutationFn:()=>stage==='pickup'?api.pickupBundle(bundle.bundleId,code.trim()):
      api.confirmBundleReceipt(bundle.bundleId,{receivedQty:Number(qty),code:code.trim()}),
    onSuccess:()=>{
      showToast(stage==='pickup'?'Pickup verified by QR.':'Receipt verified by QR.','success');
      close();
      void client.invalidateQueries({predicate:q=>q.queryKey[0]!=='handoff'});
    },
  });
  const valid=code.trim().startsWith('K1.'+stage+'.'+bundle.bundleId+'.');
  return <form className="scan-panel" onSubmit={e=>{e.preventDefault();if(valid)confirm.mutate();}}>
    <p>{stage==='pickup'?'Ask hub staff to show this bundle’s QR from Collection Points.':'Ask the volunteer for the receipt QR in My Deliveries.'}</p>
    <button className="relief-chip" type="button" onClick={()=>{setCamera(!camera);setError('');}}>{camera?'Stop camera':'Use camera'}</button>
    {camera&&<video ref={video} muted playsInline/>}
    <label>Read QR image <input type="file" accept="image/*" onChange={async e=>{
      const file=e.target.files?.[0];
      if(!file)return;
      setCamera(false);setError('');setCode('');
      try {
        const img=await createImageBitmap(file);
        const data=await decode(img,img.width,img.height);
        img.close();
        if(!data)throw Error();
        setCode(data);
      } catch {setError('Could not read a QR code from that image.');}
    }}/></label>
    <label>Or paste code <input required maxLength={300} value={code} onChange={e=>{setCode(e.target.value);setError('');}}/></label>
    {stage==='receipt'&&<label>Items actually received <input type="number" min={0} max={200} required value={qty} onChange={e=>setQty(e.target.value)}/></label>}
    {code&&!valid&&<p role="alert">This code does not match this bundle and handoff.</p>}
    {(error||confirm.error)&&<p role="alert">{error||getErrorMessage(confirm.error)}</p>}
    <button className="relief-primary" disabled={!valid||confirm.isPending}>Verify {stage}</button>
  </form>;
}

export function Receipt({bundle:b,from,to}:{bundle:Bundle;from:string;to:string}) {
  const [open,setOpen]=useState(false);
  const events=useQuery({queryKey:['receipt-events',b.bundleId],queryFn:()=>api.getActivity(100,cityOf(b)),enabled:open});
  return <>
    <button className="relief-link" onClick={()=>setOpen(true)}>Digital receipt →</button>
    {open&&<ReliefDialog title="Delivery receipt" onClose={()=>setOpen(false)}>
      <p>{from} → {to}</p><code>{b.bundleId}</code>
      <strong>{formatCategoryQty(b.category,b.receivedQty??b.qty)} · {b.receivedQty===undefined?'Awaiting verification':b.receiptVerifiedAt?'QR verified':'Confirmed manually'}</strong>
      <p>Packed {b.qty} · Received {b.receivedQty??'pending'}</p>
      {b.pickedUpAt&&<p>Pickup {b.pickupVerifiedAt?'(QR)':''} · {new Date(b.pickedUpAt).toLocaleString()}</p>}
      {b.deliveredAt&&<p>Delivered · {new Date(b.deliveredAt).toLocaleString()}</p>}
      <h3>Trip history · latest 100 city events</h3>
      {events.isError&&<p>History unavailable</p>}
      {events.data?.filter(a=>a.entityId===b.bundleId).reverse().map(a=><small key={a.sk}>{a.summary}</small>)}
    </ReliefDialog>}
  </>;
}
