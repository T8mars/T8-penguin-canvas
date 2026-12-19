'use strict';
const fs=require('node:fs'),p=require('node:path');
const c=require('../backend/src/providers/dec19Media'),s=c.contract;
const prompt='A blue ceramic cup on a white table. Slow camera move.';
const video=(name,type,data,media)=>[name,type,{prompt,videoBuiltinSource:'seedance-nz',providerSource:'zhenzhen',duration:5,ratio:'16:9',resolution:'720p',...data},media,'video'];
const cases=c.sdModels.flatMap(model=>['video','seedance26'].map(type=>video(model+(type==='video'?'-video-node':''),type,{
  mainId:s.sd.family,model, ...(model.endsWith('-i2v')?{ratio:'adaptive'}:{}), ...(/global/.test(model)?{returnLastFrame:true}:{}),
},model.endsWith('-t2v')?[]:model.endsWith('-i2v')?['image','image']:['image','video','audio'])));
cases.push(
 video('seedance-2.6-standard-extend','seedance26',{mainId:s.sd.family,model:'seedance-2.6-standard-multi',sd26Task:'extend',ratio:'adaptive'},['video']),
 video('seedance-2.6-global-edit','seedance26',{mainId:s.sd.family,model:'seedance-2.6-global-standard-multi',sd26Task:'edit',ratio:'adaptive',duration:-1,returnLastFrame:true},['video']),
 video(s.magi,'video',{mainId:'magi-2',model:s.magi,resolution:'1080p',duration:4},[]),
 video(s.magi+'-reference','video',{mainId:'magi-2',model:s.magi,resolution:'1080p',duration:4,prompt:'Use @Image1 as reference. Camera moves right.'},['image']),
 ['stepfun-stepaudio-3-asr-max','audio',{audioProviderMode:'stepfun-asr',apiModel:s.asr},['audio'],'text','text'],
 ['stepfun-stepaudio-3-tts','audio',{audioProviderMode:'step-audio-tts',apiModel:s.tts.model,prompt:'你好，欢迎收听今天的节目。',stepAudioVoice:s.tts.voices[0],stepAudioSpeed:1},[],'audio','audio-0'],
 ['zhenzhen-gm-decision-latest','llm',{llmDecisionMode:true,decisionState:'A customer requests a refund.',decisionQuestions:JSON.stringify(s.decision.questions,null,2)},[],'text'],
);
function fragment([title,type,data,media,output,outputHandle]){
 const nodes=[
  ...media.map((kind,i)=>({id:'source-'+i,type:'upload',position:{x:0,y:60+i*240},data:{label:kind==='image'&&data.model?.endsWith('-i2v')?(i===0?'首帧（必填）':'尾帧（选填）'):kind,uploadType:kind,lockedUploadType:kind}})),
  {id:'generation',type,position:{x:400,y:60},data:{label:title,reuseResult:false,...data}},
  {id:'result',type:'output',position:{x:850,y:60},data:{label:'输出素材',outputType:output}},
 ];
 const edges=media.map((_,i)=>({id:'input-'+i,source:'source-'+i,target:'generation'}));
 edges.push({id:'output',source:'generation',target:'result',...(outputHandle?{sourceHandle:outputHandle}:{})});
 if(data.returnLastFrame){
  nodes.push({id:'last',type:'output',position:{x:850,y:280},data:{label:'尾帧',outputType:'image'}});
  edges.push({id:'last',source:'generation',sourceHandle:'last',target:'last'});
 }
 return {schema:'t8-workflow-fragment',version:1,title,nodes,edges,nodeCount:nodes.length,edgeCount:edges.length,nodeTypes:nodes.map(n=>n.type)};
}
if(require.main===module)for(const c of cases)fs.writeFileSync(p.join(__dirname,'..','docs','workflows',c[0]+'.json'),JSON.stringify(fragment(c),null,2)+'\n');
module.exports={cases,fragment};
