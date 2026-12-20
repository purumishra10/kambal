import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api, getErrorMessage } from '../api';
import { useCity } from '../context/CityContext';
import { ReliefDialog } from './ReliefDialog';

type Turn={question:string; response?:Awaited<ReturnType<typeof api.ask>>; error?:string};

export function Saathi() {
  const [open,setOpen]=useState(false);
  const {city}=useCity();
  const [turns,setTurns]=useState<Turn[]>([]);
  const [draft,setDraft]=useState('');
  const end=useRef<HTMLDivElement>(null);
  const last=turns.at(-1);
  const waiting=!!last&&!last.response&&!last.error;
  useEffect(()=>{if(open)end.current?.scrollIntoView({block:'nearest'});},[turns,open]);
  async function ask(question:string) {
    if(!question.trim()||waiting)return;
    const history=turns.slice(-9);
    setTurns([...history,{question}]);
    setDraft('');
    try {
      const response=await api.ask(city,question);
      setTurns([...history,{question,response}]);
    } catch(error) {setTurns([...history,{question,error:getErrorMessage(error)}]);}
  }
  return <>
    <button className="ask-saathi" aria-label="Ask Kambal Saathi" title="Ask Kambal Saathi" onClick={()=>setOpen(true)}>
      <svg viewBox="0 0 32 32" width="25" height="25" fill="currentColor" aria-hidden="true"><path d="M14 2Q15 15 27 16Q15 17 14 30Q13 17 1 16Q13 15 14 2M25 0Q26 6 32 7Q26 8 25 14Q24 8 18 7Q24 6 25 0"/></svg>
      <span>Ask Saathi</span>
    </button>
    {open&&<ReliefDialog title="✦ Kambal Saathi" onClose={()=>setOpen(false)}>
      <p className="relief-note">{city} · Read-only assistant · Answers use current city records.</p>
      <div className="saathi-log" role="log">
        {!turns.length&&<h3 className="font-display">How can I help tonight?</h3>}
        {turns.map((t,i)=><div key={i}>
          <div className="question">{t.question}</div>
          <div className="answer">{t.error??t.response?.text??'Checking records…'}</div>
          {t.response&&<>
            <p>{t.response.advice&&<><b>AI suggestion · </b>{t.response.advice}</>}</p>
            <small>{t.response.engine==='bedrock'?'Bedrock · verified data tools':'Local data tools'}</small>
            <div className="relief-row">{t.response.links.map(l=><Link className="relief-link" key={l.to} onClick={()=>setOpen(false)} to={l.to}>{l.label} →</Link>)}</div>
          </>}
        </div>)}
        <div ref={end}/>
      </div>
      <div className="relief-row">
        {['Tonight’s briefing','Urgent blankets','What if it drops to 4°C?','Dispatch plan','Stock at risk','Recent activity'].map(q=>
          <button className="relief-chip" key={q} disabled={waiting} onClick={()=>void ask(q)}>{q}</button>)}
      </div>
      <form className="saathi-form" onSubmit={e=>{e.preventDefault();void ask(draft);}}>
        <input aria-label="Ask about relief" maxLength={400} value={draft} onChange={e=>setDraft(e.target.value)} placeholder={'Ask about '+city+'…'}/>
        <button className="relief-primary" disabled={waiting||!draft.trim()}>Ask</button>
      </form>
    </ReliefDialog>}
  </>;
}
