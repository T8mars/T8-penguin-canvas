'use strict';
const fs=require('node:fs'), path=require('node:path');
const {fragment,cases}=require('./generate-dec19-media-workflows.cjs');
const {workflows:apps}=require('./generate-nz-comfy-app-workflows.cjs');
const {sd,magi25}=require('../backend/src/shared/dec19MediaContract.json');
const image={providerSource:'zhenzhen',imageBuiltinSource:'seedance-nz',imageOnlyOutput:true};
const video={providerSource:'zhenzhen',videoBuiltinSource:'seedance-nz'};
const prompt='A small red sailboat crosses a calm blue lake at sunrise.';
const workflows=[
  ...apps.filter(row=>['drama-script','comfyui-h3-dasiwa-avatar','comfyui-h3-dasiwa-v6',
    'comfyui-everworld-omni-1','comfyui-h3-singularity-v3','comfyui-h3-video-edit','comfyui-mj-25d'].includes(row.title)),
  ...cases.filter(([,type,data])=>sd.discount.includes(data.model)).map(fragment),
  fragment(['midjourney-v9','image',{...image,model:'midjourney',apiModel:'midjourney',prompt,
    mjNzOperation:'midjourney-imagine',mjNzSpeed:'fast',mjNzAdvancedOpen:true,mjNzVersion:'9'},[],'image']),
  ...['t2i','i2i'].map(mode=>{
    const model='qwen-image-3.5-'+mode,edit=mode==='i2i';
    return fragment([model,'image',{...image,model:'qwen-image-3.0',apiModel:model,
      prompt:edit?'Change the red sailboat to a yellow sailboat.':prompt,qwenSizingMode:'ratio',aspectRatio:'16:9',
      qwenResolution:'1k',qwenImageCount:1,qwenPromptExtend:true,qwenExtendMode:'agent',qwenThinking:true,
      ...(edit?{qwenConsistent:true}:{})},edit?['image']:[],'image']);
  }),
  ...['tts','asr'].map(mode=>{
    const model='qwen-audio-4-'+mode,asr=mode==='asr';
    return fragment([model,'audio',{audioProviderMode:'qwen3-tts',providerSource:'zhenzhen',qwenTtsModel:model,
      ...(!asr?{prompt:'春天到了，小船从安静的湖面驶过。',qwen4Format:'wav',qwen4Speed:1}:{})},
      asr?['audio']:[],asr?'text':'audio',asr?'text':'audio-0']);
  }),
  fragment(['comfyui-astra-fi','video',{...video,mainId:'comfyui-astra-fi',model:'comfyui-astra-fi',astraFps:60},['video'],'video']),
  fragment(['smart-erase','video',{...video,mainId:'video-subtitle-removal',model:'smart-erase',
    smartPresets:'subtitle',smartMode:'auto',smartFormat:'mp4',smartEncode:'Quality'},['video'],'video']),
  fragment([magi25,'video',{...video,mainId:'magi-2',model:magi25,duration:4,ratio:'16:9',resolution:'1080p',prompt},[],'video']),
];
if(require.main===module) for(const flow of workflows) {
  fs.writeFileSync(path.join(__dirname,'..','docs','workflows',flow.title+'.json'),JSON.stringify(flow,null,2)+'\n');
}
module.exports={workflows};
