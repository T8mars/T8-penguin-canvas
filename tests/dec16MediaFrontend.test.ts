import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import spec from '../backend/src/shared/dec16MediaContract.json';
import { IMAGE_MODELS, VIDEO_MODELS, SUNO_NZ_ACTIONS, videoModelsForSource } from '../src/providers/models';
import { buildDec06ImageRequest, buildDec06VideoRequest, kling45Models } from '../src/utils/dec06Media';
import { inferRunRecoveryDescriptor } from '../src/utils/runRecovery';
import { workflowManifestToFragment } from '../src/utils/workflowResource';
import { isConnectionValid } from '../src/config/portTypes';

const require = createRequire(import.meta.url);
const { cases, makeFragment } = require('../scripts/generate-dec16-media-workflows.cjs');
const authority = require('../backend/src/collaboration/runIntentAuthority');
const provider = require('../backend/src/providers/dec06Media');

test('new models are scoped to existing Budget tabs or dedicated families; old defaults are unchanged', () => {
  const { ideogram, pixverse, segment } = spec;
  assert.equal(IMAGE_MODELS.find(m => m.id === ideogram.model)?.tabLabel, 'Ideogram');
  assert.equal(VIDEO_MODELS.find(m => m.id === 'pixverse')?.apiModelOptions[0].value, 'pixverse-v6-max-global-t2v');
  assert.ok(VIDEO_MODELS.find(m => m.id === 'pixverse')?.apiModelOptions.some(m => m.value === pixverse.model));
  assert.equal(VIDEO_MODELS.find(m => m.id === 'kling-v3.0')?.apiModelOptions[0].value, 'kling-v3.0-std-t2v');
  for (const id of [...kling45Models, pixverse.model, segment.model]) {
    assert.ok(videoModelsForSource('seedance-nz').some(family => family.apiModelOptions.some(row => row.value === id)));
    assert.ok(!videoModelsForSource('zhenzhen').some(family => family.apiModelOptions.some(row => row.value === id)));
    assert.equal(inferRunRecoveryDescriptor({ provider: 'seedance-nz', model: id, taskId: 'task_fixture' })?.kind, 'media-dec06');
  }
  assert.ok(SUNO_NZ_ACTIONS.find(x => x.value === 'suno-generation')?.allowedVersions.includes(spec.sunoVersion));
});

test('frontend settings generate the model-specific wire payloads rather than legacy fields', () => {
  const { ideogram, pixverse, kling, segment } = spec;
  const noMedia = { images: [], videos: [], audios: [] };
  const idea = buildDec06ImageRequest(ideogram.model, 'Draw a blue teapot', [], {});
  assert.deepEqual(provider.buildImage(idea).payload.metadata, { ratio: '3:4', resolution: '1k' });
  const pw = buildDec06VideoRequest(pixverse.model, '@image1 shot', 3, 'auto', '480p',
    { pixverseV7Mode: 'reference', pixverseGenerateAudio: true }, { ...noMedia, images: ['image'] });
  assert.equal(provider.buildVideo(pw).payload.metadata.generate_audio, false);
  assert.equal(provider.buildVideo(pw).taskType, 'r2v');
  const ki = buildDec06VideoRequest(kling.draft, 'ignored', 3, '16:9', '480p', { kling45DraftId: ' task_fixture ' }, noMedia);
  assert.deepEqual(provider.buildVideo(ki).payload, { model: kling.draft, metadata: { draft_task_id: 'task_fixture' } });
  assert.doesNotThrow(() => provider.buildVideo(buildDec06VideoRequest(segment.model, 'ignored', 3, '16:9', '720p', {}, { ...noMedia, videos: ['video'] })));
});

test('ten saved fragments import cleanly, with valid edges and exact dispatch identities', () => {
  assert.equal(cases.length, 10);
  for (const item of cases) {
    const [stem, type, , data] = item;
    const raw = readFileSync(new URL('../docs/workflows/' + stem + '.json', import.meta.url), 'utf8');
    assert.doesNotMatch(raw, /https?:\/\/|Bearer\s|sk-|task_[A-Za-z0-9]/);
    assert.deepEqual(JSON.parse(raw), makeFragment(item));
    const graph = workflowManifestToFragment(JSON.parse(raw))!;
    const node = graph.nodes.find(n => n.id === 'generation')!;
    assert.deepEqual(authority.providerDeclarationForNode(node, graph),
      { provider: 'seedance-nz', model: type === 'image' || type === 'audio' ? data.apiModel : data.model }, stem);
    for (const edge of graph.edges) {
      assert.ok(isConnectionValid(graph.nodes.find(n => n.id === edge.source) as any, graph.nodes.find(n => n.id === edge.target) as any,
        { sourceHandle: edge.sourceHandle, targetHandle: edge.targetHandle }), stem + ': ' + edge.id);
    }
  }
});
