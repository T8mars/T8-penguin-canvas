'use strict';
const contract = require('../shared/dec19MediaContract.json');
const {sd, magi, tts, decision} = contract;
const sdModels = sd.tiers.flatMap(tier => sd.modes.map(mode => sd.family + '-' + tier + '-' + mode)).concat(sd.discount);
const lowpriceModels = [sd.lowprice, sd.flashLowprice];
const videoModels = [...sdModels, ...lowpriceModels, magi, contract.magi25];
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status, code: 'DEC19_MEDIA_CONTRACT' }); };
const isRecord = v => !!v && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
const choose = (value, allowed, defaultValue, key) => {
  if (value == null || value === '') return defaultValue;
  if (!allowed.includes(value)) fail('Invalid ' + key);
  return value;
};
const text = (value, name, max, required = false) => {
  if (value != null && typeof value !== 'string') fail('Invalid ' + name);
  const result = (value || '').trim();
  if ((required && !result) || Array.from(result).length > max) fail('Invalid ' + name + ' length');
  return result;
};
const list = (value,name) => {
  if (value == null) return [];
  if (!Array.isArray(value) || value.some(item => typeof item !== 'string' || !item.trim())) fail('Invalid ' + name);
  return value.map(item => item.trim());
};
function buildVideo(r) {
  const model = r.model;
  if (!videoModels.includes(model)) fail('Unsupported video model');
  const lowprice = lowpriceModels.includes(model);
  const discount = sd.discount.includes(model), magi25 = model === contract.magi25;
  const isMagi = model === magi || magi25, flash = model.includes('-flash-'), global = model.includes('-global-');
  const mode = isMagi || lowprice ? 'reference' : model.split('-').at(-1);
  const references = { image: list(r.images,'images'), video: list(r.videos,'videos'), audio: list(r.audios,'audios') };
  const caps = magi25 ? [50,10,10] : isMagi ? [10,5,3] : mode === 't2v' ? [0,0,0] : mode === 'i2v' ? [2,0,0] : flash ? [10,5,5] : [30,10,10];
  if (Object.values(references).some((items,i) => items.length > caps[i])) fail('Reference count exceeds the model limit');
  if (mode === 'i2v' && !references.image.length) fail('I2V requires its first frame');
  if (mode === 'multi' && !Object.values(references).some(items=>items.length)) fail('Multi requires a reference');
  const resolution = choose(r.resolution, discount ? sd.discountResolutions : isMagi ? ['1080p'] : global && flash ? sd.globalFlashResolutions : flash || lowprice ? sd.resolutions.slice(0,2) : sd.resolutions, isMagi ? '1080p' : '720p', 'resolution');
  const task = mode === 'multi' ? choose(r.referenceTask, global ? sd.tasks : sd.tasks.slice(0,3), 'auto', 'reference task') : undefined;
  if (['extend','edit'].includes(task) && !references.video.length) fail('Extend/Edit requires a source video');
  const ratio = mode === 'i2v' || ['extend','edit'].includes(task) ? 'adaptive' : choose(r.ratio, discount || isMagi || lowprice ? sd.ratios.slice(1) : sd.ratios, '16:9', 'ratio');
  const metadata = { resolution: global ? resolution : resolution.replace(/^native/,''),
    ratio, ...(task ? {omni_reference_task_type:task} : {}) };
  const prompt = text(r.prompt,'prompt',discount ? 7000 : lowprice ? sd.lowpriceMaxPrompt : isMagi ? 15000 : Infinity,true)
    .replace(/@(image|video|audio)\s*(\d+)/gi,(_,kind,n)=>'@'+kind[0].toUpperCase()+kind.slice(1).toLowerCase()+n);
  const payload = {model,prompt,metadata};
  const seconds = r.seconds ?? 5;
  if (global && (seconds === -1 || task === 'edit')) metadata.duration = -1;
  else if (!discount && !lowprice && !isMagi && !global && !flash && seconds === -1) payload.seconds = '5';
  else {
    if (!Number.isInteger(seconds) || seconds < 4 || seconds > 30) fail('Duration must be 4–30 seconds');
    payload.seconds = String(seconds);
  }
  if (!discount && !isMagi && !lowprice) {
    if (r.generate_audio != null && typeof r.generate_audio !== 'boolean') fail('Invalid generate_audio');
    metadata.generate_audio = r.generate_audio !== false;
  }
  if (global) {
    if (r.seed != null && (!Number.isInteger(r.seed) || r.seed < 0 || r.seed > 2147483647)) fail('Invalid seed');
    if (r.return_last_frame != null && typeof r.return_last_frame !== 'boolean') fail('Invalid return_last_frame');
    if (r.seed != null) metadata.seed = r.seed;
    if (r.return_last_frame != null) metadata.return_last_frame = r.return_last_frame;
  }
  return {model, taskType: mode, payload, references};
}
function buildTts(r) {
  if (r.model !== tts.model) fail('Unsupported StepAudio model');
  if (r.audioUrls?.length || r.videoUrls?.length || r.images?.length) fail('Step Audio TTS cannot use reference media');
  const speed = r.speed ?? 1;
  if (typeof speed !== 'number' || !Number.isFinite(speed) || speed < .5 || speed > 2) fail('Step Audio speed must be 0.5–2');
  const voice = choose(r.voice,tts.voices,tts.voices[0],'Step Audio voice');
  return {model:tts.model,prompt:text(r.prompt,'prompt',5000,true),metadata:{voice,speed}};
}
const keyOk = name => /^[^\u0000-\u001f\u007f]{1,120}$/.test(name) && !['__proto__','constructor','prototype'].includes(name);
function buildDecision(r) {
  const state = text(r.state,'state',262144,true);
  if (r.model != null && r.model !== decision.model) fail('Unsupported decision model');
  if (!isRecord(r.questions) || !Object.keys(r.questions).length) fail('Questions must be a nonempty JSON object');
  const questions = {};
  const entries = Object.entries(r.questions);
  if (entries.length > 32) fail('Too many questions');
  for (const [name,q] of entries) {
    if (!keyOk(name) || !isRecord(q) || q.type !== 'choice' || !isRecord(q.criteria)) fail('Invalid choice question');
    const criteria = Object.entries(q.criteria);
    if (criteria.length < 2 || criteria.length > 32 || criteria.some(([key])=>!keyOk(key))) fail('Invalid criteria');
    questions[name] = {type:'choice',instructions:text(q.instructions,'instructions',4000,true),
      criteria:Object.fromEntries(criteria.map(([key,value])=>[key,text(value,'criterion',4000,true)]))};
  }
  if (Buffer.byteLength(JSON.stringify(questions)) > 128 * 1024) fail('Questions are too large');
  return {model:decision.model,state,questions};
}
function decisionResult(data, request) {
  const body = data?.answers ? data : data?.data;
  if (!isRecord(body?.answers)) fail('Decision returned no structured answers',502);
  const answers = {};
  for(const [name,q] of Object.entries(request.questions)) {
    const item = Object.hasOwn(body.answers,name) ? body.answers[name] : null;
    if(!isRecord(item) || !Object.hasOwn(q.criteria,item.choice)) fail('Decision returned an invalid choice',502);
    const probabilities = isRecord(item.probabilities) ? Object.fromEntries(Object.entries(item.probabilities)
      .filter(([key,v]) => Object.hasOwn(q.criteria,key) && typeof v === 'number' && v >= 0 && v <= 1)) : {};
    answers[name] = {type:'choice',choice:item.choice,probabilities,
      ...(typeof item.confidence === 'number' && item.confidence >= 0 && item.confidence <= 1 ? {confidence:item.confidence} : {})};
  }
  return {answers,firstChoice:answers[Object.keys(request.questions)[0]].choice};
}
module.exports = {contract,sdModels,lowpriceModels,videoModels,buildVideo,buildTts,buildDecision,decisionResult};
