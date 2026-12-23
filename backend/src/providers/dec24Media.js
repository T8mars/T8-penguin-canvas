'use strict';
const contract = require('../shared/dec24MediaContract.json');
const dec19 = require('./dec19Media');
const fail = (message, status = 400) => { throw Object.assign(new Error(message), {status}); };
const record = value => !!value && typeof value === 'object' && !Array.isArray(value);
const validText = (value, max) => typeof value === 'string' && value.trim() && [...value].length <= max;

function buildSpeech({ model, prompt, voice, speed, instructions }) {
  if (!contract.tts.includes(model)) fail('Unknown speech model');
  const inworld = model.startsWith('inworld-');
  const voices = inworld ? contract.voices.inworld : contract.voices.voxtral;
  const metadata = {voice:voice ?? Object.keys(voices)[0]};
  if (!validText(prompt, inworld ? 4000 : 5000)) fail('Invalid speech text length');
  if (typeof metadata.voice !== 'string' || !Object.hasOwn(voices,metadata.voice)) fail('Invalid voice');
  if (inworld) {
    metadata.speed = speed ?? 1;
    if (!Number.isFinite(metadata.speed) || metadata.speed < 0.5 || metadata.speed > 1.5) fail('Invalid speech speed');
    if (model === 'inworld-tts-2' && instructions) {
      if (!validText(instructions,1000)) fail('Invalid speech instructions');
      metadata.instructions = instructions.trim();
    }
  }
  return {model,prompt:prompt.trim(),metadata};
}

function buildEmbedding({model,input}) {
  if (!contract.embeddings.includes(model)) fail('Unknown embedding model');
  const items = Array.isArray(input) ? input : [input];
  if (!items.length || items.some(text => typeof text !== 'string' || !text.trim())) fail('Expected nonempty text inputs');
  return {model,input};
}
function embeddingResult(data, request) {
  const count = Array.isArray(request.input) ? request.input.length : 1;
  if (!Array.isArray(data?.data) || data.data.length !== count) fail('Embedding count mismatch',502);
  const vectors = Array(count);
  let dimensions;
  for (const row of data.data) {
    const {index,embedding} = row || {};
    if (!Number.isInteger(index) || index < 0 || index >= count || vectors[index] ||
        !Array.isArray(embedding) || !embedding.length || embedding.some(v=>!Number.isFinite(v)) ||
        (dimensions && dimensions !== embedding.length)) fail('Invalid embedding response',502);
    dimensions = embedding.length;
    vectors[index] = embedding;
  }
  return {model:request.model,vectors,dimensions};
}

function buildSnap({model,state,questions,images = []}) {
  if (model !== contract.snap || !validText(state,262144) || !record(questions)
      || !Object.keys(questions).length || Object.keys(questions).length > 32
      || Buffer.byteLength(JSON.stringify(questions)) > 131072) fail('Invalid decision request');
  if (!Array.isArray(images) || images.length > 16 || images.some(s=>typeof s !== 'string' || !s.trim())) fail('Invalid decision images');
  for (const [name,q] of Object.entries(questions)) {
    if (!name.trim() || ['__proto__','prototype','constructor'].includes(name) || !record(q)
      || !validText(q.instructions,4000) || !['choice','score','noul'].includes(q.type)
      || Object.keys(q).length !== (q.type === 'noul' ? 2 : 3)) fail('Invalid decision question');
    if (q.type === 'choice') dec19.buildDecision({state,questions:{[name]:q}});
    if (q.type === 'score' && (!Array.isArray(q.criteria) || !q.criteria.length ||
        q.criteria.some(label=>!validText(label,4000)))) fail('Expected ordered score labels');
  }
  return {model,state:state.trim(),questions};
}
function snapResult(data, request) {
  const answers = data?.answers ?? data?.data?.answers;
  if (!record(answers)) fail('Missing decision answers',502);
  const entries = Object.entries(request.questions).map(([name,q])=>{
    const item = Object.hasOwn(answers,name) && answers[name];
    if (!record(item) || !Object.hasOwn(item,q.type) || item[q.type] == null || (q.type === 'choice' && !Object.hasOwn(q.criteria,item.choice))) {
      fail('Invalid decision answer',502);
    }
    return [name,item];
  });
  return {answers:Object.fromEntries(entries),firstChoice:entries[0][1].choice ?? ''};
}
module.exports = {contract,buildSpeech,buildEmbedding,embeddingResult,buildSnap,snapResult};
