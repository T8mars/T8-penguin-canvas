import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { transformSync } from 'esbuild';
import { renderToStaticMarkup } from 'react-dom/server';
import { orderMaterials } from '../src/components/nodes/useOrderedMaterials.ts';
import * as catalog from '../src/utils/nzComfyApps.ts';
import * as timeout from '../src/utils/providerTimeoutPolicy.ts';
import { shouldCollectNodeTextOutput } from '../src/utils/imageNodeOutputMode.ts';

const require = createRequire(import.meta.url);
const {code} = transformSync(readFileSync(new URL('../src/components/nodes/NzComfyAppNode.tsx',import.meta.url),'utf8'),
  {loader:'tsx',jsx:'automatic',format:'cjs',target:'node22'});

// Exercise the actual JSX, change events and run callback without mounting a live canvas or a paid provider.
function setup(model:string, language='zh-CN'){
  const data:any={model,appParams:{},prompt:'walk',status:'idle'};
  const media:any={images:[],audios:[],videos:[],texts:[]};
  const requests:any[]=[],outputs:any[]=[],submitted:any[]=[];
  let run:any, fail=false;
  const submit=async(req:any)=>{
    requests.push(req);
    if(fail)throw Object.assign(new Error('HTTP 400'),{code:'NZ_H3_MP4_REJECTED'});
    return {taskId:'unit-1'};
  };
  const mocks:Record<string,any>={
    '@xyflow/react':{Handle:()=>null,Position:{Left:0,Right:1}},
    'react-i18next':{useTranslation:()=>({i18n:{language}})},
    '../../hooks/useRunTrigger':{useRunTrigger:(_:string,fn:any)=>{run=fn;return ()=>{};}},
    '../../utils/canvasRunRequest':{},
    '../../utils/providerTimeoutPolicy':timeout,
    '../../utils/nzComfyApps':catalog,
    './useUpdateNodeData':{useUpdateNodeData:()=> (patch:any)=>Object.assign(data,patch)},
    './useUpstreamMaterials':{useUpstreamMaterials:()=>media},
    './useOrderedMaterials':{useOrderedMaterials:orderMaterials},
    '../../services/generation':{
      submitSeedreamNz:submit,submitDec06Video:submit,submitSeedanceNzAudio:submit,
      querySeedreamNz:async()=>({status:'completed',urls:Array.from({length:catalog.apps[data.model].outputs},(_,i)=>'img'+i)}),
      queryDec06Video:async()=>({status:'succeeded',videoUrls:data.model==='comfyui-h3-video-edit'?['clip','compare']:['clip'],...(data.model==='drama-script'?{resultText:'scene one'}:{})}),
      querySeedanceNzAudio:async()=>data.unavailable?{status:'failed',failReason:'provider_unavailable'}:({status:'succeeded',audioUrl:'voice',audioUrls:['voice']}),
    }
  };
  const mod:any={exports:{}};
  new Function('module','require','setTimeout',code)(mod,(key:string)=>mocks[key]??require(key),(resolve:()=>void)=>resolve());
  const render=()=>mod.exports.default({id:'test',data});
  return {data,media,requests,outputs,submitted,render,reject:()=>{fail=true;},
    run:()=>run({providerRequest(){},providerSubmitted:(v:any)=>submitted.push(v),polling(){},providerResponse(){},output:(v:any)=>outputs.push(v)})};
}
function find(node:any,type:string):any[]{
  if(Array.isArray(node))return node.flatMap(n=>find(n,type));
  if(!node?.props)return [];
  return [...(node.type===type?[node.props]:[]),...find(node.props.children,type)];
}
function change(control:any,value:string){
  const e:any={currentTarget:{value}};
  control.onChange(e);
  e.currentTarget=null;
}

test('both languages render 6 categories and 21 real controls, with the selected model preserved',()=>{
  for(const language of ['zh-CN','en-US']){
    const x=setup(catalog.appModels[0],language);
    const seen=new Set<string>();
    for(const group of find(x.render(),'select')[0].children){
      change(find(x.render(),'select')[0],group.props.value);
      const options=find(find(x.render(),'select')[1].children,'option');
      for(const opt of options){
        change(find(x.render(),'select')[1],opt.value);
        const tree=x.render();
        assert.equal(find(tree,'select')[1].value,opt.value);
        assert.ok(renderToStaticMarkup(tree).includes(opt.value));
        assert.equal(find(tree,'textarea').length,Number(!!catalog.apps[opt.value].prompt)+(['drama-script','comfyui-yue2-v2'].includes(opt.value)?2:0));
        seen.add(opt.value);
      }
    }
    assert.equal(find(x.render(),'select')[0].children.length,6);
    assert.deepEqual(seen,new Set(catalog.appModels));
  }
});

test('swap reordering, MP4 error and switching applications never submit a second job',async()=>{
  const x=setup('comfyui-h3-person-swap');
  x.media.images=[{id:'ref',url:'img'}];
  x.media.videos=[{id:'previous',url:'prev'},{id:'source',url:'src'}];
  x.data.appParams.context_enabled=true;
  const down=find(x.render(),'button').find(b=>b.children==='↓'&&!b.disabled);
  down.onClick();
  x.render();x.reject();
  await assert.rejects(x.run(),/400/);
  assert.equal(x.requests.length,1);
  assert.deepEqual(x.requests[0].videos,['src','prev']);
  assert.equal(x.submitted.length,0);
  assert.equal(x.outputs.length,0);
  assert.match(x.data.error,/40 MiB/);
  change(find(x.render(),'select')[1],'comfyui-h3-character-swap');
  assert.equal(x.data.error,'');
  const y=setup('comfyui-h3-continue');
  assert.doesNotMatch(renderToStaticMarkup(y.render()),/视频预检/);
  y.media.videos=[{id:'previous',url:'prev'}];
  assert.match(renderToStaticMarkup(y.render()),/视频预检/);
  assert.deepEqual(x.data.appParams,{});
  assert.equal(x.requests.length,1);
});

test('all 27 run handlers emit the expected media, including 3/7 images and both speech apps',async()=>{
  for(const [model,spec] of Object.entries(catalog.apps)){
    const x=setup(model);
    for(const [key,range] of Object.entries(spec.inputs))x.media[key]=Array.from({length:range[0]},(_,i)=>({id:key+i,url:key+i}));
    x.render();await x.run();
    assert.equal(x.requests.length,1);
    assert.equal(x.submitted[0].recovery.kind,catalog.recoveryKinds[spec.kind]);
    const count=model==='comfyui-h3-video-edit'?2:spec.outputs;
    assert.equal(x.outputs[0].assets.length,count);
    if(model==='drama-script'){
      assert.equal(x.data.text,'scene one');
      assert.equal(x.outputs[0].assets[0].kind,'text');
      assert.equal(shouldCollectNodeTextOutput('nzComfyApp',x.data),true);
      assert.match(renderToStaticMarkup(x.render()),/scene one/);
      continue;
    }
    assert.equal(x.data[spec.kind+'Urls'].length,count);
    assert.equal(x.data.status,'success');
    assert.equal(shouldCollectNodeTextOutput('nzComfyApp',x.data),false);
    assert.ok(renderToStaticMarkup(x.render()).includes(x.data[spec.kind+'Url']));
  }
});

test('fractional MJ inputs, music text, zero duration and planning are captured synchronously; changes reset parameters',async()=>{
  const x=setup('comfyui-mj-25d');
  change(find(x.render(),'input')[0],'0.75');
  change(find(x.render(),'input')[1],'1.5');
  x.render();await x.run();
  assert.deepEqual(x.requests[0].params,{ratio:'9:16',megapixels:0.75,scale_by:1.5});
  change(find(x.render(),'select')[0],'music');
  assert.equal(x.data.model,'comfyui-yue2-v2');
  assert.deepEqual(x.data.appParams,{});
  change(find(x.render(),'input')[0],'0');
  change(find(x.render(),'textarea')[1],'[Verse]\nA new day');
  change(find(x.render(),'textarea')[2],'X:1\nK:C\nCDEF');
  change(find(x.render(),'select')[2],'off');
  x.render();await assert.rejects(x.run(),/ABC/);
  assert.equal(x.requests.length,1);
  change(find(x.render(),'select')[2],'full');
  x.render();await x.run();
  assert.deepEqual(x.requests[1].params,{max_seconds:0,lyrics:'[Verse]\nA new day',abc:'X:1\nK:C\nCDEF',cot:'full'});
  change(find(x.render(),'input')[0],'1.5');
  x.render();await assert.rejects(x.run(),/整数/);
  assert.equal(x.requests.length,2);
  const y=setup('comfyui-yue2-v2');
  y.data.unavailable=true;
  y.render();await assert.rejects(y.run(),/上游服务暂不可用/);
  assert.equal(y.requests.length,1);
  assert.equal(y.outputs.length,0);
});
