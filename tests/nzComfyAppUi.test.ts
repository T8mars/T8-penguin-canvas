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
      queryDec06Video:async()=>({status:'succeeded',videoUrls:['clip']}),
      querySeedanceNzAudio:async()=>({status:'succeeded',audioUrl:'voice',audioUrls:['voice']}),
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

test('both languages render 5 categories and 19 real controls, with the selected model preserved',()=>{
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
        assert.equal(find(tree,'textarea').length,Number(!!catalog.apps[opt.value].prompt));
        seen.add(opt.value);
      }
    }
    assert.equal(find(x.render(),'select')[0].children.length,5);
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

test('all 19 run handlers emit the expected media, including 3/7 images and both speech apps',async()=>{
  for(const [model,spec] of Object.entries(catalog.apps)){
    const x=setup(model);
    for(const [key,range] of Object.entries(spec.inputs))x.media[key]=Array.from({length:range[0]},(_,i)=>({id:key+i,url:key+i}));
    x.render();await x.run();
    assert.equal(x.requests.length,1);
    assert.equal(x.submitted[0].recovery.kind,catalog.recoveryKinds[spec.kind]);
    assert.equal(x.outputs[0].assets.length,spec.outputs);
    assert.equal(x.data[spec.kind+'Urls'].length,spec.outputs);
    assert.equal(x.data.status,'success');
    assert.equal(shouldCollectNodeTextOutput('nzComfyApp',x.data),false);
    assert.ok(renderToStaticMarkup(x.render()).includes(x.data[spec.kind+'Url']));
  }
});
