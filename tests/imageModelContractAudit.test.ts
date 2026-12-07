import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createRequire } from 'node:module';
import sharp from 'sharp';
import * as models from '../src/providers/models';
import { buildNewImageRequest, NEW_IMAGE_TABS } from '../src/utils/g26Krea';
import { isPreviewImage } from '../src/utils/previewMuseFlux';
import { NOV19 } from '../src/utils/nov19Models';
import { collectUpstreamMaterials } from '../src/components/nodes/useUpstreamMaterials';
import { seedreamNzRuntimeModel, seedreamNzValidation } from '../src/utils/seedreamNzContract';
import catalog from '../backend/src/shared/creativeModelCatalog.json';
const require = createRequire(import.meta.url);
const provider = require('../backend/src/providers/seedanceNz.js');
const g26 = require('../backend/src/providers/g26Krea3d.js');
const source = readFileSync(new URL('../src/components/nodes/ImageNode.tsx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('the production budget menu retains both the multi-reference Seedream and single-image layer family', () => {
  const from = source.indexOf('{IMAGE_MODELS\n              .filter');
  const to = source.indexOf('\n              .map((m)', from);
  assert.ok(from >= 0 && to > from);
  const context = { ...models, NEW_IMAGE_TABS, isPreviewImage, NOV19, isZhenzhenBudgetPlatformSelected: true,
    MAI_IMAGE_TAB: 'mai-image-2-6', MOSS_IMAGE_MODEL: 'moss-image', VOSR2_IMAGE_UPSCALE_MODEL: 'vosr2-image-upscale' };
  const ids: string[] = Array.from(runInNewContext(source.slice(from + 1, to), context), (m: any) => m.id);
  assert.ok(ids.includes('seedream-v5-pro'));
  assert.ok(ids.includes('seedream-layer-decomposition'));
  assert.equal(models.IMAGE_MODELS.find(m => m.id === 'seedream-v5-pro')?.maxReferenceImages, 10);
  assert.equal(models.IMAGE_MODELS.find(m => m.id === 'seedream-layer-decomposition')?.maxReferenceImages, 1);
  const switchFrom = source.indexOf("    if (newDef.paramKind === 'seedream-v5') {", source.indexOf('const switchModel ='));
  const switchTo = source.indexOf("    if (newDef.paramKind === 'seedream-layer')", switchFrom);
  assert.ok(switchFrom >= 0 && switchTo > switchFrom);
  const updates: Record<string, unknown>[] = [];
  for (const [isZhenzhenBudgetPlatformSelected, channel] of [[true, 'seedance-nz'],[false, 'zhenzhen']] as const) {
    runInNewContext('(function () {' + source.slice(switchFrom,switchTo) + '})()', {
      isZhenzhenBudgetPlatformSelected, newDef: models.IMAGE_MODELS.find(m => m.id === 'seedream-v5-pro'),
      update: (patch: Record<string, unknown>) => updates.push({ ...patch }),
    });
    assert.equal(updates.at(-1)?.seedreamApiSource, channel);
    assert.equal(updates.at(-1)?.imageBuiltinSource, channel);
  }
});

test('Dola Pro and Flash submit ten upstream references with exact order and reject the eleventh; layer stays one', async () => {
  const refs = await Promise.all(Array.from({length:10}, async (_, index) => 'data:image/png;base64,' + (
    await sharp({create:{width:8,height:8,channels:3,background:{r:index*20,g:127,b:255}}}).png().toBuffer()
  ).toString('base64')));
  const incoming = [{id:'upload',type:'upload',data:{imageUrl:refs[0],imageUrls:refs}}];
  const upstream = collectUpstreamMaterials(incoming, new Map(), new Map(), []).images.map(m=>m.url);
  assert.deepEqual(upstream, refs);
  for (const family of ['overseas','overseas-flash'] as const) {
    const submitted: any[]=[];
    let uploads=0;
    const fetchImpl=async (url: string, init: RequestInit) => {
      if (url.endsWith('/files/upload')) return Response.json({url:'https://fixture.example/ref-' + (++uploads) + '.png'});
      submitted.push(JSON.parse(String(init.body)));
      return Response.json({task_id:'synthetic'});
    };
    const prompt='Combine references in their supplied order';
    const opts={baseUrl:'https://fixture.example',fetchImpl,uploadIntervalMs:0,uploadCacheTtlMs:0};
    assert.equal(seedreamNzValidation(family,'1k',prompt,upstream.length),null);
    const model=seedreamNzRuntimeModel(family,10);
    await provider.submitImageTask({modelFamily:family,images:upstream,prompt,resolution:'1k'}, 'fixture',opts);
    assert.equal(uploads,10);
    assert.deepEqual(submitted,[{model,prompt,metadata:{resolution:'1k',output_format:'png'},images:refs.map((_,i)=>'https://fixture.example/ref-'+(i+1)+'.png')}]);
    await assert.rejects(provider.buildImagePayload({modelFamily:family,images:[...upstream,refs[0]],prompt},'fixture',opts), /10/);
    assert.equal(uploads,10);
  }
  await assert.rejects(provider.buildImagePayload({model:'dola-seedream-5.0-pro-layer-decomposition',images:refs.slice(0,2)},'fixture',{fetchImpl:()=>assert.fail('should not upload')}),/只能提供 1/);
});

test('image catalog reports documented Flux, Qwen, Kling and GPT Image reference bounds', () => {
  for (const [id,limit] of [['flux-3-image-t2i',0],['flux-3-image-klein-t2i',0],['flux-3-image-i2i',10],['flux-3-image-klein-i2i',10],['qwen-image-global-2.1',10],['kling-v4-image',10],['zhenzhen-image-g-v2-lowprice',16]] as const) {
    const row=catalog.image.find(x=>x.provider==='seedance-nz'&&x.model===id)!;
    assert.equal(row.parameters.maxReferenceImages,limit,id);
    assert.equal(row.parameters.supportsReference,limit!==0,id);
  }
  assert.equal(catalog.image.find(x=>x.model==='qwen-image-global-2.1')?.family,'qwen-image-global-2.1');
});

test('G2.6 Lowprice SVG uses the documented text-only request with one output; static mode remains unchanged', () => {
  const model='zhenzhen-image-g-v2.6-lowprice', prompt='A single outline of a leaf';
  const request=buildNewImageRequest(model,prompt,[],{g26Mode:'svg',g26Size:'1:1',g26Count:4});
  assert.deepEqual(g26.buildImage(request).payload,
    {model,prompt,n:1,size:'1:1',output_format:'svg',svg:{model:'gpt-5.4-mini'}});
  assert.throws(()=>g26.buildImage({...request,images:['fixture']}),/text-only/);
  assert.throws(()=>g26.buildImage({...request,output_compression:80}),/compression/);
  assert.deepEqual(g26.buildImage(buildNewImageRequest(model,prompt,[],{})).payload,
    {model,prompt,n:1,size:'1:1',resolution:'1k',quality:'auto',output_format:'png'});
});
