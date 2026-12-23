import {useTranslation} from 'react-i18next';
import type {speechSelection} from '../../utils/dec24Media';

export default function SpeechControls({speech:s,data,update,busy}:{
  speech:ReturnType<typeof speechSelection>;data:Record<string,any>;update:(values:Record<string,any>)=>void;busy:boolean;
}) {
  const {t} = useTranslation();
  const field = 'block w-full min-w-0 rounded border p-1 text-xs';
  const style = {background:'var(--t8-bg-panel)',color:'var(--t8-text-main)',borderColor:'var(--t8-border)'};
  return <fieldset disabled={busy} className="nodrag nowheel min-w-0 space-y-2 text-xs">
    <select className={field} style={style} value={s.model} aria-label={t('nodes:generation.dec24.model')}
      onChange={e=>update({[s.key]:e.target.value,error:null,status:'idle',transcript:'',transcriptEvidenceText:'',text:'',texts:[],audioUrls:[],audioUrl:''})}>
      {s.choices.map(v=><option key={v} value={v}>{v}</option>)}
    </select>
    {s.asr ? <>
      <label className="block">{t('nodes:generation.dec24.language')}
        <input className={field} style={style} value={data.speechLanguage || ''} maxLength={16}
          onChange={e=>update({speechLanguage:e.target.value})}/></label>
      <select className={field} style={style} value={data.speechFormat ?? 'json'} aria-label={t('nodes:generation.dec24.format')}
        onChange={e=>update({speechFormat:e.target.value})}>
        <option value="json">JSON</option><option value="verbose_json">{t(s.inworld?'nodes:generation.dec24.words':'nodes:generation.dec24.segments')}</option>
      </select>
    </> : <>
      <label className="block">{t('nodes:generation.dec24.voice')}
        <select className={field} style={style} value={s.voice} onChange={e=>update({[s.voiceKey]:e.target.value})}>
          {Object.entries(s.voices).map(([id,label])=><option key={id} value={id}>{id} · {label}</option>)}
        </select></label>
      {s.inworld && <label className="block">{t('nodes:generation.dec24.speed')} · {data.inworldSpeed ?? 1}×
        <input className="block w-full" type="range" min="0.5" max="1.5" step="0.05" value={data.inworldSpeed ?? 1} onChange={e=>update({inworldSpeed:Number(e.target.value)})}/></label>}
      {s.model==='inworld-tts-2' && <label className="block">{t('nodes:generation.dec24.instructions')}
        <textarea rows={2} maxLength={1000} className={field} style={style} value={data.inworldInstructions || ''} onChange={e=>update({inworldInstructions:e.target.value})}/></label>}
      <div className="opacity-75">{s.inworld ? '4,000' : '5,000'} {t('nodes:generation.dec24.speech')}</div>
    </>}
  </fieldset>;
}
