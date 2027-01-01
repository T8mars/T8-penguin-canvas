'use strict';
const fs = require('node:fs'), path = require('node:path');
const {fragment, cases: sd} = require('./generate-dec19-media-workflows.cjs');
const {cases: kling, makeFragment} = require('./generate-dec16-media-workflows.cjs');
const apps = require('../backend/src/shared/nzComfyApps.json');
const workflows = sd.filter(([name])=>name.startsWith('seedance-2.6-global-flash-')).map(fragment);
workflows.push(...kling.filter(([name])=>name.startsWith('kling-v4.5-preview-') && !name.endsWith('t2v')).map(makeFragment));
workflows.push(fragment(['kling-v4.5-preview-i2v-reference','video',{
  mainId:'kling-v3.0',model:'kling-v4.5-preview-i2v',providerSource:'zhenzhen',videoBuiltinSource:'seedance-nz',
  kling45Mode:'reference',ratio:'16:9',duration:4,resolution:'480p',
  prompt:'Image 1 and Image 2 appear together in a calm scene. Slow camera movement.',
},['image','image'],'video']));
for (const [model,spec] of Object.entries(apps)) {
  const media = Object.entries(spec.inputs).flatMap(([key,[min]])=>Array(min).fill(key.slice(0,-1)));
  const appParams = Object.fromEntries(Object.entries(spec.fields).map(([k,v])=>[k,Array.isArray(v)?v[0]:v]));
  if (model==='comfyui-yue2-v2') appParams.lyrics='[instrumental]';
  const prompt = model==='comfyui-yue2-v2' ? 'Acoustic folk, gentle guitar, brushed drums, no vocals'
    : model==='comfyui-mj-25d' ? 'A small ceramic lighthouse on a grassy cliff at sunset, stylized 2.5D illustration, warm colors.'
    : spec.kind==='audio' ? '清晨的阳光洒在湖面上。' : model==='comfyui-flux-2-klein-inpaint' ? 'A small wooden boat.'
    : model==='comfyui-moss-guanlan' ? 'A watercolor of a tiny sailboat at sunrise.' : 'The subject moves gently. Soft daylight, steady camera.';
  const flow = fragment([model,'nzComfyApp',{model,appParams,...(spec.prompt>0?{prompt}:{})},media,model==='drama-script'?'text':spec.kind]);
  flow.nodes.forEach((node,i)=>{
    if(node.type!=='upload') return;
    const labels={
      'comfyui-qwen-2511-tryon':['人物 3:4','服装'],
      'comfyui-indextts2':['授权音色 WAV','情绪 WAV'],
      'comfyui-h3-person-swap':['角色 PNG','原视频 MP4'],
      'comfyui-flux-2-klein-inpaint':['透明蒙版 RGBA PNG'],
    };
    node.data.label = labels[model]?.[i] || (i+1)+' · '+media[i];
  });
  workflows.push(flow);
}
workflows.push(fragment(['comfyui-yue2-v2-song','nzComfyApp',{
  model:'comfyui-yue2-v2', prompt:'Warm acoustic folk, soft female vocal, gentle piano and acoustic guitar, short song',
  appParams:{max_seconds:60,cot:'melody',lyrics:"[Verse]\nMorning sunlight on the bay\nLittle boats are on their way\n[Chorus]\nFollow the tide, follow the sun\nHere is where our day begins",abc:''},
},[],'audio']));
if (require.main===module) for (const flow of workflows)
  fs.writeFileSync(path.join(__dirname,'..','docs','workflows',flow.title+'.json'),JSON.stringify(flow,null,2)+'\n');
module.exports={workflows};
