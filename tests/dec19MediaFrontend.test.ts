import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { isConnectionValid, getNodePortKinds } from '../src/config/portTypes.ts';
import { workflowManifestToFragment } from '../src/utils/workflowResource.ts';
import { selectSingleSourceHandleData, selectSourceHandleData } from '../src/utils/sourceHandleData.ts';

const require = createRequire(import.meta.url);
const { cases, fragment } = require('../scripts/generate-dec19-media-workflows.cjs');

test('all 31 saved workflows import with their original models, handles and valid connections', () => {
  assert.equal(cases.length,31);
  for (const row of cases) {
    const title = row[0];
    const saved = JSON.parse(readFileSync(new URL('../docs/workflows/'+title+'.json', import.meta.url),'utf8'));
    assert.deepEqual(saved,fragment(row),title);
    const parsed = workflowManifestToFragment(saved);
    assert.ok(parsed,title);
    assert.equal(parsed.nodes.length,saved.nodes.length,title);
    assert.equal(parsed.edges.length,saved.edges.length,title);
    const nodes = new Map(parsed.nodes.map(node=>[node.id,node]));
    const prior: typeof parsed.edges = [];
    for (const edge of parsed.edges) {
      assert.ok(isConnectionValid(nodes.get(edge.source) as never,nodes.get(edge.target) as never,edge,prior),title+': '+edge.id);
      prior.push(edge);
    }
  }
});

test('SD2.6, MAGI, Step Audio and Decision expose only their actual port kinds', () => {
  const nodes = Object.fromEntries(cases.map((row:any[])=>[row[0],fragment(row).nodes.find((node:any)=>node.id==='generation')]));
  const kinds = (name:string, direction:'input'|'output', handle?:string) => getNodePortKinds(nodes[name] as never,direction,handle);
  assert.deepEqual(kinds('seedance-2.6-flash-t2v','input'),['text']);
  assert.deepEqual(kinds('seedance-2.6-standard-i2v','input'),['text','image']);
  assert.equal(kinds('seedance-2.6-global-edit','output','last')[0],'image');
  assert.deepEqual(kinds('seedance-2.6-standard-multi','output','last'),[]);
  assert.deepEqual(kinds('magi-2-per-task','input'),['text','image','video','audio']);
  assert.deepEqual(kinds('stepfun-stepaudio-3-asr-max','input'),['audio']);
  assert.deepEqual(kinds('stepfun-stepaudio-3-asr-max','output','text'),['text']);
  assert.deepEqual(kinds('stepfun-stepaudio-3-tts','input'),['text']);
  assert.deepEqual(kinds('stepfun-stepaudio-3-tts','output','audio-0'),['audio']);
  assert.deepEqual(kinds('zhenzhen-gm-decision-latest','input'),['text']);
  const global={model:'seedance-2.6-global-standard-multi',videoUrl:'/out/video.mp4',lastFrameUrl:'/out/tail.png'};
  assert.deepEqual(selectSourceHandleData(global,new Set(['last'])),[{imageUrl:'/out/tail.png',imageUrls:['/out/tail.png']}]);
  assert.equal(selectSingleSourceHandleData(global,'last').videoUrl,undefined);
  assert.equal(selectSourceHandleData(global,new Set([null]))[0].videoUrl,'/out/video.mp4');
});
