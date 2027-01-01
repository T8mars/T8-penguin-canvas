import { Handle, Position, type NodeProps } from '@xyflow/react';
import { useTranslation } from 'react-i18next';
import { useRunTrigger } from '../../hooks/useRunTrigger';
import { requestCanvasNodeRun } from '../../utils/canvasRunRequest';
import { minimumProviderMediaPollCount } from '../../utils/providerTimeoutPolicy';
import { apps, appModels, appDefaults, appOutput, emptyAppOutputs, isNumberRange, recoveryKinds,
  type AppParams, type ComfyAppRequest } from '../../utils/nzComfyApps';
import { submitDec06Video, submitSeedanceNzAudio, submitSeedreamNz,
  queryDec06Video, querySeedanceNzAudio, querySeedreamNz } from '../../services/generation';
import { useUpdateNodeData } from './useUpdateNodeData';
import { useUpstreamMaterials, type Material } from './useUpstreamMaterials';
import { useOrderedMaterials } from './useOrderedMaterials';

const groups = [...new Set(Object.values(apps).map(spec=>spec.group))];
const words:Record<string,[string,string]> = {
  image:['图像创作','Image'],voice:['语音合成','Speech'],music:['音乐生成','Music'],h3:['H3 视频','H3 Video'],motion:['动作与换角','Motion & swap'],video:['视频生成与处理','Video tools'],
  megapixels:['像素量 (MP)','Megapixels'],scale_by:['放大倍数','Scale factor'],
  lyrics:['歌词（可选）','Lyrics (optional)'],abc:['ABC 乐谱（可选）','ABC score (optional)'],
  max_seconds:['时长上限 (秒)','Max seconds'],cot:['创作规划','Planning'],
  full:['完整规划','Full'],melody:['旋律规划','Melody'],off:['关闭规划','Off'],
  images:['图片','Images'],audios:['音频','Audio'],videos:['视频','Video'],texts:['文本','Text'],
  resolution:['分辨率','Resolution'],ratio:['画幅','Aspect'],seconds:['时长 (秒)','Duration (s)'],duration_seconds:['时长 (秒)','Duration (s)'],
  start_time:['起点 (秒)','Start (s)'],end_time:['终点 (秒)','End (s)'],lip_sync:['对口型','Lip sync'],
  enhance_prompt:['优化提示词（额外收费）','Enhance prompt (extra charge)'],context_enabled:['使用上一段视频','Use previous clip'],
  action_enabled:['武戏模式','Action mode'],source_compression:['原视频压缩','Source compression'],
  skip_first_frames:['跳过帧数','Skip frames'],frame_load_cap:['加载帧数','Load frames'],reference_resolution:['参考分辨率','Reference resolution'],
  motion_strength:['运动强度','Motion strength'],compare:['对比视频','Comparison video'],
  output_language:['剧本语言','Script language'],voice_language:['对白语言','Dialogue language'],
  script_format_example:['格式示例','Format example'],script_format_instructions:['格式要求','Formatting instructions'],
  return_pkg:['附带文件包','Include package'],
  landscape:['横屏','Landscape'],jitter_model:['抖动模型','Jitter model'],jitter_prompt:['抖动提示词','Jitter prompt'],motion_restore:['动作还原增强','Restore motion'],
};
const field = {width:'100%',minWidth:0,padding:6,borderRadius:6,background:'var(--bg-secondary)',border:'1px solid var(--border-primary)',color:'inherit'};
const pollIntervalMs=4000, maxPolls=minimumProviderMediaPollCount(pollIntervalMs,1350);
const urls = (list:Material[])=>list.map(m=>m.url);

export default function NzComfyAppNode({id,data,selected}:NodeProps) {
  const {i18n}=useTranslation();
  const en=i18n.language?.startsWith('en');
  const tr=(zh:string,eng:string)=>en?eng:zh;
  const label=(k:string)=>words[k]?.[en?1:0]||k;
  const update=useUpdateNodeData(id);
  const model=String(data.model??appModels[0]);
  const valid=Object.hasOwn(apps,model);
  const spec=apps[valid?model:appModels[0]];
  const params:AppParams={...appDefaults(spec),...data.appParams as AppParams};
  const change=(k:string,v:string|boolean|number)=>update({appParams:{...params,[k]:v}});
  const upstream=useUpstreamMaterials(id);
  const order=data.materialOrder as string[]|undefined;
  const media={
    images:useOrderedMaterials(upstream.images,order),videos:useOrderedMaterials(upstream.videos,order),
    audios:useOrderedMaterials(upstream.audios,order),texts:useOrderedMaterials(upstream.texts,order),
  };
  const prompt=urls(media.texts).join('\n').trim()||String(data.prompt||'').trim();
  const request:ComfyAppRequest={model,params,images:urls(media.images),videos:urls(media.videos),audios:urls(media.audios),
    ...(spec.prompt && prompt?{prompt}:{})};
  const busy=data.status==='generating';
  const choose=(next:string)=>{
    if (!next || next===model || busy) return;
    update({model:next,appParams:{},...emptyAppOutputs,status:'idle',taskId:'',error:'',progress:''});
  };
  const move=(list:Material[],index:number,delta:number)=>{
    const all=Object.values(media).flat().map(m=>m.id);
    const a=all.indexOf(list[index].id), b=all.indexOf(list[index+delta].id);
    [all[a],all[b]]=[all[b],all[a]];
    update({materialOrder:all});
  };
  const cancel=useRunTrigger(id,async reporter=>{
    if (!valid || busy) throw Error(tr('应用不可用或正在运行','Unavailable or running'));
    const provider='seedance-nz', kind=spec.kind, signal=reporter.signal;
    try {
      for(const key of ['images','videos','audios'] as const){
        const [min,max]=spec.inputs[key]||[0,0];
        if(media[key].length<min || media[key].length>max) throw Error(label(key)+': '+min+'–'+max);
      }
      if(!spec.prompt && media.texts.length) throw Error(tr('请断开文本输入','Disconnect text input'));
      if(Number(spec.prompt)>0 && !prompt) throw Error(tr('请输入提示词或文本','Prompt or text required'));
      if(model==='comfyui-yue2-v2' && params.cot==='off' && String(params.abc).trim())
        throw Error(tr('填写 ABC 乐谱时请选择完整规划或旋律规划。','ABC scores require full or melody planning.'));
      for(const [key,def] of Object.entries(spec.fields)){
        if(!Array.isArray(def) || !isNumberRange(model,key)) continue;
        const value=params[key];
        if(typeof value!=='number' || !Number.isFinite(value) || value<Number(def[1]) || value>Number(def[2])
          || (['max_seconds','motion_strength','duration_seconds'].includes(key) && !Number.isInteger(value))
          || (model==='comfyui-h3-singularity-v3' && key==='duration_seconds' && params.resolution==='0.7MP' && value>15))
          throw Error(label(key)+': '+def[1]+'–'+def[2]+(key==='max_seconds'?tr('（整数）',' (integer)'):''));
      }
      if(typeof spec.prompt==='number' && spec.prompt && Array.from(prompt).length>Math.abs(spec.prompt))
        throw Error(tr('提示词过长，最多 ','Prompt too long. Maximum: ')+Math.abs(spec.prompt));
      update({status:'generating',error:'',progress:'',taskId:''});
      await reporter.providerRequest({provider,model});
      const submit=kind==='image'?submitSeedreamNz:kind==='video'?submitDec06Video:submitSeedanceNzAudio;
      const result=await submit(request,{signal,submissionKey:reporter.providerSubmissionKey});
      const taskId=result.taskId;
      if(!taskId) throw Error(tr('未返回任务 ID，请勿重复提交','No task ID. Do not resubmit.'));
      const recovery={kind:recoveryKinds[kind],taskId,model,pollIntervalMs,maxPolls};
      await reporter.providerSubmitted({...result,provider,model,upstreamTaskId:taskId,recovery});
      update({taskId});
      for(let n=1;n<=maxPolls;n++){
        signal?.throwIfAborted();
        await reporter.polling({provider,model,taskId,recovery,pollCount:n});
        await new Promise(resolve=>setTimeout(resolve,pollIntervalMs));
        signal?.throwIfAborted();
        const r=kind==='image'?await querySeedreamNz(taskId,{signal},model as keyof typeof import('../../../backend/src/shared/nzComfyApps.json')):
          kind==='video'?await queryDec06Video(taskId,model,{signal}):await querySeedanceNzAudio(taskId,{signal},{model});
        signal?.throwIfAborted();
        if(r.status==='failed' && !r.recoverable){
          await reporter.providerResponse({provider,model,upstreamTaskId:taskId,status:'failed',pollCount:n});
          const reason=('failReason' in r && r.failReason)||r.error;
          if(model==='comfyui-yue2-v2' && reason==='provider_unavailable')
            throw Error(tr('YuE2 上游服务暂不可用，未生成音频。请稍后再试，勿重复提交。','YuE2 is temporarily unavailable. No audio was generated. Try again later, not repeatedly.'));
          throw Error(reason||tr('生成失败','Generation failed'));
        }
        if(!['completed','succeeded'].includes(r.status)){update({progress:String(r.progress||'')});continue;}
        if (model==='drama-script') {
          const text=('resultText' in r && r.resultText || '').trim();
          const fileUrls=('fileUrls' in r && r.fileUrls || []).filter(url=>url.startsWith('/files/output/'));
          if (!text && !fileUrls.length) throw Error(tr('剧本为空，请恢复原任务','Empty script. Recover the original task.'));
          await reporter.providerResponse({provider,model,upstreamTaskId:taskId,status:'succeeded',pollCount:n,usage:r.usage});
          signal?.throwIfAborted();
          update({...emptyAppOutputs,text,texts:text?[text]:[],fileUrls,status:'success',progress:'100%',error:''});
          const assets=[...(text?[{kind:'text',text}]:[]),...fileUrls.map(sourceUrl=>({kind:'file',sourceUrl}))];
          await reporter.output({status:'succeeded',outputCount:assets.length,assets});
          return;
        }
        const outputs=('urls' in r?r.urls:'audioUrl' in r?r.audioUrls||[r.audioUrl]:'videoUrls' in r && r.videoUrls?.length?r.videoUrls:'videoUrl' in r?[r.videoUrl]:[])?.filter((s):s is string=>!!s);
        const expected=model==='comfyui-h3-video-edit' && params.compare ? 2 : spec.outputs;
        if(!outputs || outputs.length!==expected) throw Error(tr('结果不完整，请恢复原任务','Incomplete results. Recover the original task.'));
        await reporter.providerResponse({provider,model,upstreamTaskId:taskId,status:'succeeded',pollCount:n,usage:r.usage});
        signal?.throwIfAborted();
        update({...appOutput(kind,outputs),status:'success',progress:'100%',error:''});
        await reporter.output({status:'succeeded',outputCount:outputs.length,assets:outputs.map(sourceUrl=>({kind,sourceUrl}))});
        return;
      }
      throw Error(tr('轮询超时，请恢复原任务','Polling timed out. Recover the original task.'));
    } catch(e) {
      const message=e instanceof Error && 'code' in e && e.code==='NZ_H3_MP4_REJECTED'
        ? tr('H3 视频预检未通过（400），尚未开始生成。请检查每段 MP4 是否带音轨、24 fps 且不超过 40 MiB，确认素材顺序及对应尺寸和时长。若均符合，请联系小屋排查读取权限，勿反复提交。',
          'H3 video precheck failed (400) before generation. Check each MP4: audio, 24 fps, ≤40 MiB, order, dimensions and duration. If correct, ask the provider to check file access instead of resubmitting.')
        : e instanceof Error?e.message:String(e);
      update(signal?.aborted?{status:'idle',error:''}:{status:'error',error:message});
      throw e;
    }
  },'nzComfyApp',{lifecycleAware:true,captureHistoryInput:()=>({...request,localRefImages:request.images,localRefVideos:request.videos,localRefAudios:request.audios})});

  return <div className="node-card" style={{width:342,borderRadius:14,background:'var(--bg-primary)',color:'var(--text-primary)',border:'2px solid '+(selected?'var(--accent-primary)':'var(--border-primary)')}}>
    <Handle type="target" position={Position.Left}/><Handle type="source" position={Position.Right}/>
    <div className="px-3 py-2 font-bold">{tr('小屋 ComfyUI 应用','Budget ComfyUI Apps')}</div>
    <div className="nodrag nopan nowheel p-3 pt-0 text-xs space-y-2">
      <fieldset disabled={busy} className="min-w-0 space-y-2">
        <select aria-label={tr('应用分类','Category')} style={field} value={spec.group} onChange={e=>{const group=e.currentTarget.value;choose(appModels.find(m=>apps[m].group===group)||'')}}>
          {groups.map(g=><option key={g} value={g}>{label(g)}</option>)}
        </select>
        <select aria-label={tr('应用','App')} style={field} value={model} onChange={e=>choose(e.currentTarget.value)}>
          {!valid && <option value={model}>{model}</option>}
          {appModels.filter(m=>apps[m].group===spec.group).map(m=><option key={m} value={m}>{en?apps[m].en:apps[m].title} · {m}</option>)}
        </select>
        <div style={{color:'var(--text-secondary)',overflowWrap:'anywhere'}}>{model}<br/>{spec.hint}</div>
        {(model==='comfyui-h3-person-swap' || (model==='comfyui-h3-continue' && (media.videos.length>0 || params.context_enabled))) && <div role="note" className="text-amber-500">
          {tr('小屋视频预检可能返回 400，符合要求的 MP4 也可能被拒绝，请勿重复提交。','Provider may reject valid MP4 files (400). Do not repeatedly submit.')}
        </div>}
        {(['images','videos','audios','texts'] as const).map(k=>{
          const list=media[k], limit=k==='texts'?undefined:spec.inputs[k];
          if(!limit && !list.length) return null;
          return <div key={k}>{label(k)} · {list.length}{limit?' / '+[...new Set(limit)].join('–'):''}
            <div className="max-h-32 overflow-auto">{list.map((m,i)=><div key={m.id} className="flex gap-2 items-center py-1">
              <span>{i+1}</span>{k==='images' && <img src={m.url} className="w-9 h-9 object-contain" alt=""/>}
              <span className="truncate flex-1">{m.label||'#'+(m.sourceNodeSerialId||m.sourceNodeId)}</span>
              <button disabled={!i} onClick={()=>move(list,i,-1)}>↑</button>
              <button disabled={i===list.length-1} onClick={()=>move(list,i,1)}>↓</button>
            </div>)}</div>
          </div>;
        })}
        {spec.group==='music' && <div style={{color:'var(--text-secondary)'}}>
          {tr('提示词描述曲风、乐器和人声。纯音乐请注明无人声，歌词填 [instrumental]。时长填 0 使用模型默认值，实际时长可能更短。',
            'Describe style, instruments and vocals. For instrumentals, specify no vocals and use [instrumental] as lyrics. Set 0 for the default duration; music may end earlier.')}
        </div>}
        {!!spec.prompt && <textarea rows={3} style={field} value={String(data.prompt||'')}
          placeholder={media.texts.length?tr('上游文本优先','Using upstream text'):tr('提示词 / 文本','Prompt / Text')+(spec.prompt===true?'':' · ≤'+Math.abs(Number(spec.prompt)))}
          onChange={e=>update({prompt:e.currentTarget.value})}/>}
        <div className="grid grid-cols-2 gap-2">{Object.entries(spec.fields).map(([k,def])=>
          typeof def==='string'?<label key={k} className="col-span-2">{label(k)}
            <textarea rows={3} style={field} value={String(params[k])} onChange={e=>change(k,e.currentTarget.value)}
              placeholder={model==='drama-script'?tr('可选','Optional'):k==='abc'?tr('填写乐谱需开启创作规划','Requires full or melody planning'):tr('分段歌词或 [instrumental]','Section lyrics or [instrumental]')}/>
          </label>:Array.isArray(def)?<label key={k}>{label(k)}
            {isNumberRange(model,k)?<input type="number" style={field} min={def[1]} max={model==='comfyui-h3-singularity-v3' && k==='duration_seconds' && params.resolution==='0.7MP'?15:def[2]}
              step={k==='megapixels'||k==='scale_by'?'any':1} value={String(params[k])} onChange={e=>change(k,e.currentTarget.value===''?'':Number(e.currentTarget.value))}/>:
              <select style={field} value={String(params[k])} onChange={e=>change(k,typeof def[0]==='number'?Number(e.currentTarget.value):e.currentTarget.value)}>
                {def.map(v=><option key={v} value={v}>{k==='cot'?label(String(v)):v}</option>)}</select>}
          </label>:<label key={k} className="col-span-2 flex gap-2"><input type="checkbox" checked={params[k]===true} onChange={e=>change(k,e.currentTarget.checked)}/>{model==='comfyui-h3-video-edit' && k==='enhance_prompt'?tr('优化提示词','Enhance prompt'):label(k)}</label>
        )}</div>
      </fieldset>
      {data.error ? <div role="alert" className="break-words">{String(data.error)}</div>:null}
      <button style={field} disabled={!valid} onClick={()=>busy?cancel():requestCanvasNodeRun(id)}>
        {busy?tr('取消','Cancel')+' '+String(data.progress||''):tr('运行应用','Run app')}
      </button>
      {data.status==='success' && <div className="max-h-96 overflow-auto">
        {spec.kind==='image' && (data.imageUrls as string[]||[]).map(src=><img key={src} alt="" src={src} className="w-full"/>)}
        {model==='drama-script' ? <>
          <textarea readOnly rows={8} style={field} value={String(data.text||'')} aria-label={tr('剧本','Script')}/>
          {(data.fileUrls as string[]||[]).filter(url=>url.startsWith('/files/output/')).map((url,index)=>
            <a key={url} className="block underline" href={url} download>{tr('保存剧本文件','Save script file')} {index+1}</a>)}
        </> : spec.kind==='video' && (data.videoUrls as string[]||[String(data.videoUrl||'')]).map(src=><video key={src} controls preload="metadata" src={src} className="w-full"/>)}
        {spec.kind==='audio' && <audio controls src={String(data.audioUrl||'')} className="w-full"/>}
      </div>}
    </div>
  </div>;
}
