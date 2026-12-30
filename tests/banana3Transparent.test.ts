import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import express from 'express';
import React from 'react';
import ts from 'typescript';
import sharp from 'sharp';
import { banana3Budget as spec, banana3Ratios, buildBanana3Budget, isBanana3Layers } from '../backend/src/shared/banana3BudgetContract.mjs';
import { BANANA3_BUDGET_OPTIONS, isZhenzhenBudgetImageModel } from '../src/providers/models';
import { inferRunRecoveryDescriptor } from '../src/utils/runRecovery';
import { readHistoryBudgetImageInput } from '../src/utils/historyBudgetImageInput';
import history from '../backend/src/shared/generationHistoryInputContract.json';
import { submitSeedreamNz, querySeedreamNz } from '../src/services/generation';

const require = createRequire(import.meta.url);
const { providerDeclarationForNode } = require('../backend/src/collaboration/runIntentAuthority.js');
const { recoveryRequest } = require('../backend/src/services/runRecovery.js');
const models = [spec.standard, spec.lowprice];
const settings = (apiModel: string) => ({
  model: 'nano-banana-3', apiModel, providerSource: 'zhenzhen', imageBuiltinSource: 'seedance-nz',
  providerId: '', providerModel: '', aspectRatio: '1:1', sizeLevel: '8K',
});

test('Banana 3: both generation profiles preserve old defaults and reject invalid fields', () => {
  const schema = require('../backend/src/shared/canvasNodeSchema.json').types.find((t: any) => t.type === 'image').generation.allowedDataFields;
  assert.deepEqual(schema.banana3Background.enum, spec.backgrounds);
  assert.equal(BANANA3_BUDGET_OPTIONS[0].value, spec.lowprice);
  for (const model of models) {
    const ratio = model === spec.standard ? '1:1' : 'auto';
    const max = model === spec.standard ? 10000 : 5000;
    assert.equal(isZhenzhenBudgetImageModel(model), true);
    assert.deepEqual(providerDeclarationForNode({type:'image', data:settings(model)}),{provider:'seedance-nz',model});
    assert.ok(schema.apiModel.enum.includes(model) && schema.model.enum.includes('nano-banana-3'));
    assert.ok(banana3Ratios(model).every(r => schema.aspectRatio.enum.includes(r)));
    assert.ok(spec.resolutions.every(r => schema.sizeLevel.enum.includes(r)));
    const base = { model, prompt: 'leaf' };
    for (const background of [undefined,'opaque']) {
      assert.deepEqual(buildBanana3Budget({...base,background}).payload,{...base,aspect_ratio:ratio,resolution:'1K'});
    }
    const valid = buildBanana3Budget({...base, prompt:'a'.repeat(max), images:Array(14).fill('image'), resolution:'8k', background:'transparent'});
    assert.equal(valid.payload.background, 'transparent');
    assert.equal(valid.payload.resolution,'8K');
    assert.equal(valid.images.length,14);
    for (const patch of [{background:null},{background:'auto'},{background:true},{background:'png'},{seed:0},{output_format:'png'}, {images:Array(15).fill('ref')},{prompt:'a'.repeat(max+1)}]) {
      assert.throws(() => buildBanana3Budget({...base,...patch}),{status:400});
    }
    const descriptor = inferRunRecoveryDescriptor({provider:'seedance-nz',model,taskId:'fixture'});
    const req = recoveryRequest('http://localhost',descriptor);
    assert.equal(req.options.method,'GET');
    assert.ok(req.url.endsWith('/fixture?model='+model));
  }
  assert.throws(()=>buildBanana3Budget({model:spec.standard,prompt:'leaf',aspect_ratio:'auto'}));
  for (const model of [spec.layers,spec.layersLowprice]) {
    assert.throws(()=>buildBanana3Budget({model,images:['x'],background:'transparent'}));
  }
});

test('ImageNode uses the actual PNG checkbox and request; stale fields never leak into layers or workshop', () => {
  const src = fs.readFileSync(new URL('../src/components/nodes/ImageNode.tsx',import.meta.url),'utf8');
  const file = ts.createSourceFile('ImageNode.tsx',src,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  const expr = new Map<string, string>();
  function visit(node:ts.Node) {
    if(ts.isVariableDeclaration(node) && node.initializer) expr.set(node.name.getText(file),node.initializer.getText(file));
    if(ts.isJsxExpression(node) && node.expression?.getText(file).startsWith('isBanana3Generation && (')) expr.set('checkbox',node.expression.getText(file));
    ts.forEachChild(node,visit);
  }
  visit(file);
  const compiled=new Map<string,string>();
  function evaluate(key:string,ctx:Record<string,unknown>) {
    const expression=expr.get(key);assert.ok(expression,key);
    if(!compiled.has(key)) compiled.set(key,ts.transpileModule('('+expression+')',{fileName:'test.tsx',compilerOptions:{target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText);
    return vm.runInNewContext(compiled.get(key)!,ctx);
  }
  for (const apiModel of [...models,spec.layers,spec.layersLowprice,'gemini-nano-banana-3']) {
    const d:Record<string,unknown>={};
    const ctx:any={React,apiModel,isZhenzhenBudgetImageSelected:isZhenzhenBudgetImageModel(apiModel),modelDef:{id:'nano-banana-3'},
      BANANA3_WORKSHOP:{family:'nano-banana-3'},banana3Budget:spec,isBanana3LayerModel:isBanana3Layers,translate:(s:string)=>s,
      finalPrompt:'leaf',upstreamImages:['ref'],effectiveAspectRatio:'1:1',effectiveSizeLevel:'1K',d,update:(patch:any)=>Object.assign(d,patch)};
    for(const key of ['isBanana3Budget','isBanana3Layers','isBanana3Generation','banana3Background']) ctx[key]=evaluate(key,ctx);
    const view=evaluate('checkbox',ctx);
    if(models.includes(apiModel)) {
      const input=view.props.children[0];
      assert.equal(input.props.checked,false);
      assert.equal(evaluate('banana3BudgetRequest',ctx).background,undefined);
      const event:any={currentTarget:{checked:true}};
      input.props.onChange(event); event.currentTarget=null;
      ctx.banana3Background=evaluate('banana3Background',ctx);
      assert.equal(evaluate('checkbox',ctx).props.children[0].props.checked,true);
      assert.equal(evaluate('banana3BudgetRequest',ctx).background,'transparent');
      input.props.onChange({currentTarget:{checked:false}});
      assert.equal(d.banana3Background,'opaque');
    } else {
      assert.equal(view,false);
      ctx.banana3Background='transparent';
      const request=evaluate('banana3BudgetRequest',ctx);
      if(isBanana3Layers(apiModel)) assert.ok(request && !('background' in request));
      else assert.equal(request,undefined);
    }
  }
});

test('history uses archived background and ordered references, not a new live selection', () => {
  function restore(model:string, extra:Record<string,unknown>) {
    return readHistoryBudgetImageInput({banana3Background:'transparent',historyResolvedInput:{
      schema:history.imageSettingsContextSchema,origin:'frontend-common-context',prompt:'leaf',referenceImages:['b','a','b'],
      basicSettings:{...settings(model),...extra}}});
  }
  for(const model of models){
    const restored=restore(model,{banana3Background:'transparent'});
    assert.equal(restored.settings.banana3Background,'transparent');
    assert.deepEqual(restored.media.map(item=>item.url),['b','a','b']);
    assert.throws(()=>restore(model,{banana3Background:'wrong'}));
  }
  assert.equal(restore(spec.lowprice,{}).settings.banana3Background,'opaque');
  assert.throws(()=>restore(spec.standard,{}));
});

test('client → proxy → real payload builder → mocked upstream → RGBA PNG stored without transcoding',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'t8-nb3-png-'));
  const cfg=require('../backend/src/config.js'),provider=require('../backend/src/providers/seedanceNz.js');
  const old={SETTINGS_FILE:cfg.SETTINGS_FILE,OUTPUT_DIR:cfg.OUTPUT_DIR};
  const http=globalThis.fetch;
  const original={submitImageTask:provider.submitImageTask,queryImageTask:provider.queryImageTask};
  const remote=require('../backend/src/utils/safeRemoteMediaFetch.js'),download=remote.safeRemoteMediaFetch;
  const pixels=Buffer.from([100,55,23,0,5,11,200,127,250,99,25,255]);
  const png=await sharp(pixels,{raw:{width:3,height:1,channels:4}}).png().toBuffer();
  let outputPng = png;
  const submitted:any[]=[];
  const fetchImpl=async(url:string,init:any)=>{
    const dest=new URL(url);
    assert.equal(dest.origin,'https://api.seedance.nz');
    if(dest.pathname==='/v1/files/upload')return Response.json({url:'https://example.test/ref.png'});
    if(init.method==='POST'){
      assert.equal(dest.pathname,'/v1/image/generations');
      submitted.push(JSON.parse(init.body));
      return Response.json({task_id:'fixture-'+submitted.length});
    }
    const model=submitted[Number(dest.pathname.split('-').pop())-1].model;
    return Response.json({data:{model,status:'SUCCESS',content:{image_url:'https://example.test/output.png'}}});
  };
  let server:any;
  t.after(()=>{
    globalThis.fetch=http; server?.close(); Object.assign(cfg,old); Object.assign(provider,original);
    remote.safeRemoteMediaFetch=download; fs.rmSync(dir,{recursive:true,force:true});
  });
  cfg.SETTINGS_FILE=path.join(dir,'settings.json');cfg.OUTPUT_DIR=dir;
  fs.writeFileSync(cfg.SETTINGS_FILE,JSON.stringify({zhenzhenSd2ApiKey:'isolated-test-key'}));
  for(const [name,fn] of Object.entries(original))provider[name]=(value:any,key:string,opts:any)=>fn(value,key,{...opts,fetchImpl,uploadIntervalMs:0});
  remote.safeRemoteMediaFetch=async(url:string)=>{
    assert.equal(url,'https://example.test/output.png');return {buffer:outputPng,contentType:'image/png',url};
  };
  const app=express();app.use(express.json());app.use('/api/proxy',require('../backend/src/routes/proxy.js'));
  server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  globalThis.fetch=(input,init)=>{
    assert.ok(String(input).startsWith('/api/proxy/'));
    return http('http://127.0.0.1:'+server.address().port+input,init);
  };
  for (const model of ['zhenzhen-image-nb-3','zhenzhen-image-nb-3-lowprice'] as const) {
    for (const edit of [false,true]) {
      const submittedTask=await submitSeedreamNz({model,prompt:'leaf',background:'transparent',resolution:'8K',
        images:edit?['data:image/png;base64,'+png.toString('base64')]:[]});
      assert.deepEqual(submitted.at(-1),{model,prompt:'leaf',aspect_ratio:model===spec.standard?'1:1':'auto',
        resolution:'8K',background:'transparent',...(edit?{images:['https://example.test/ref.png']}:{})});
      assert.equal(submittedTask.model,model);
      const result=await querySeedreamNz(submittedTask.taskId!,{},model);
      assert.equal(result.status,'completed');
      const filename=path.basename(result.urls![0]);assert.match(filename,/\.png$/);
      const saved=fs.readFileSync(path.join(dir,filename));
      assert.deepEqual(saved,png);
      assert.deepEqual(await sharp(saved).raw().toBuffer(),pixels);
    }
  }
  assert.equal(submitted.length,4);
  const opaque = sharp(png).removeAlpha();
  for (const withAlpha of [false, true]) {
    outputPng = await (withAlpha ? opaque.clone().ensureAlpha() : opaque.clone()).png().toBuffer();
    assert.equal((await sharp(outputPng).metadata()).hasAlpha, withAlpha);
    await assert.rejects(querySeedreamNz('fixture-1', {}, 'zhenzhen-image-nb-3'),
      {status:502, code:'NB3_TRANSPARENCY_MISSING'});
    await assert.rejects(querySeedreamNz('fixture-3', {}, 'zhenzhen-image-nb-3-lowprice', 'transparent'),
      {status:502, code:'NB3_TRANSPARENCY_MISSING'});
  }
  assert.equal(submitted.length,4, 'invalid output must not trigger another generation');
  const plain = await submitSeedreamNz({model:'zhenzhen-image-nb-3-lowprice',prompt:'leaf'});
  assert.ok(!('background' in submitted.at(-1)));
  assert.equal((await querySeedreamNz(plain.taskId!, {}, 'zhenzhen-image-nb-3-lowprice')).status, 'completed');
});
