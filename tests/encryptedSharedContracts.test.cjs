const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { encryptFile, rewriteRequires } = require('../electron/encrypt.cjs');
test('encrypted shared ESM factories load through relative lazy imports without plaintext modules', async () => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 't8-encrypted-contracts-'));
  const source = path.join(scratch, 'source'), output = path.join(scratch, 'encrypted');
  try {
    for (const dir of ['shared', 'providers']) fs.mkdirSync(path.join(source, dir), { recursive: true });
    const factories = [['nov21ModelsContract','createNov21ModelsContract'], ['h3TurboContract','createH3TurboContract'], ['seedream55DraftContract','createSeedream55DraftContract'], ['tripo3dContract','createTripoContract'], ['nov19ModelsContract','createNov19ModelsContract'], ['magi2Contract','buildMagi2Payload'], ['happyWanContract','buildHappyWanPayload'], ['banana3BudgetContract','buildBanana3Budget'], ['seedanceDiscountContract','createSeedanceDiscountContract']];
    for (const [name] of factories) for (const extension of ['.mjs','.json']) {
      const input = path.join(source,'shared',name+extension);
      fs.copyFileSync(path.join(__dirname,'../backend/src/shared',name+extension),input);
      encryptFile(input,source,output);
    }
    const voiceFile=path.join(source,'shared/qwenAudio31Voices.json');fs.copyFileSync(path.join(__dirname,'../backend/src/shared/qwenAudio31Voices.json'),voiceFile);encryptFile(voiceFile,source,output);
    const shim = path.join(source,'providers/probe.js');
    fs.writeFileSync(shim, `module.exports = async () => Promise.all([${factories.map(([name,factory]) => name==='banana3BudgetContract' ? "import('../shared/banana3BudgetContract.mjs').then(m => m.buildBanana3Budget({model:m.banana3Budget.layers,images:['fixture'],num_layers:3}))" : `import('../shared/${name}.mjs').then(m => m.${factory}(require('../shared/${name}.json')${name==='nov19ModelsContract'?",require('../shared/qwenAudio31Voices.json')":name==='magi2Contract'?",{model:'magi-2',prompt:'probe',seed:0}":name==='happyWanContract'?",{model:'happywan-standard-t2v',prompt:'probe'}":''}))`)}]);`);
    encryptFile(shim,source,output);
    require('../electron/loader.cjs');
    const [nov21,h3,seedream,tripo,nov19,magi,happyWan,banana3,discount] = await require(path.join(output,'providers/probe.t8c'))();
    assert.equal(banana3.payload.metadata.num_layers, 3);
    assert.equal(discount.build({model:'seedance-2.0-discount-t2v',prompt:'probe'}).payload.seconds, '5');
    assert.equal(h3.build({model:'minimax-h3-comfyui-charswap-fast-token',images:['fixture'],videos:['fixture'],seconds:'5'}).prompt, undefined);
    assert.equal(happyWan.payload.seconds, '5');
    assert.equal(magi.payload.metadata.seed, 0);
    assert.equal(h3.build({model:'minimax-h3-image',prompt:'probe',seed:0}).metadata.seed,0);
    assert.equal(seedream.buildDraft({model:'seedance-2.5-standard-draft-to-video',draft_task_id:'fixture'}).metadata.draft_task_id,'fixture');
    assert.ok(tripo);assert.equal(nov21.audio({model:'zhenzhen/gm-2.5-flash-tts',prompt:'hello'}).metadata.voice,'Kore');
    assert.equal(nov19.audio({model:'qwen-audio-3.1-tts-next',prompt:'hello',metadata:{seed:0,channels:'2'}}).metadata.channels,'2');
    for (const [name] of factories) { assert.ok(fs.existsSync(path.join(output,'shared',name+'.t8c'))); assert.ok(!fs.existsSync(path.join(output,'shared',name+'.mjs'))); }
  } finally {
    assert.equal(path.dirname(path.resolve(scratch)),path.resolve(os.tmpdir()));
    assert.ok(path.basename(scratch).startsWith('t8-encrypted-contracts-'));
    fs.rmSync(scratch,{recursive:true,force:true});
  }
});
test('only literal relative ESM imports are rewritten; remote and computed imports stay untouched', () => {
  const source = `import('../shared/example.mjs'); import('https://example.com/x.mjs'); import(variable); require('../shared/example.mjs');`;
  const result = rewriteRequires(source);
  assert.match(result,/Promise\.resolve\(\)\.then/);
  assert.match(result,/require\('\.\.\/shared\/example\.t8c'\)/);
  assert.ok(result.includes("import('https://example.com/x.mjs')"));
  assert.ok(result.includes('import(variable)'));
});
