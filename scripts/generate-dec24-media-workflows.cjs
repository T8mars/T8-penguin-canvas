'use strict';
const fs = require('node:fs'), path = require('node:path');
const {fragment} = require('./generate-dec19-media-workflows.cjs');
const contract = require('../backend/src/shared/dec24MediaContract.json');
const h3 = require('../backend/src/shared/h3TurboContract.json');
const moss = require('../backend/src/shared/mossImageContract.json');
const slug = model => model.replaceAll('/','-');
const video = {providerSource:'zhenzhen',videoBuiltinSource:'seedance-nz'};
const drama = {...video,mainId:h3.video.model,model:h3.tudou.model,duration:3,resolution:'480p',ratio:'16:9',h3ComfySeed:-1};
const snap = {llmDecisionMode:true,decisionModel:contract.snap,decisionState:'A customer requests a refund.',
  snapQuestions:JSON.stringify({team:{type:'choice',instructions:'Which team?',criteria:{billing:'Payments and refunds',support:'Technical support'}},
    refund:{type:'noul',instructions:'Refund requested?'},urgency:{type:'score',instructions:'Urgency?',criteria:['low','medium','high']}},null,2)};
const cases = [
  [slug(drama.model),'video',{...drama,prompt:'A red paper boat on a river at sunrise. Slow camera movement.'},[],'video'],
  [slug(drama.model)+'-reference','video',{...drama,prompt:'<Picture 1> comes to life in rhythm with <Audio 1>.'},['image','audio'],'video'],
  [moss.krea.model,'image',{model:moss.model,apiModel:moss.krea.model,providerSource:'zhenzhen',imageBuiltinSource:'seedance-nz',
    aspectRatio:'3:4',sizeLevel:'1k',prompt:'A watercolor of a red paper boat on calm blue water.'},[],'image'],
  [contract.upscale,'video',{...video,mainId:'zhenzhen-upscaler',model:contract.upscale,aliyunBitrate:10},['video'],'video'],
  ...[...contract.tts,...contract.asr].map(apiModel=>{
    const audioProviderMode = apiModel.startsWith('inworld-') ? 'inworld' : 'voxtral';
    const asr = contract.asr.includes(apiModel);
    return [apiModel,'audio',{audioProviderMode,apiModel,[audioProviderMode+'Model']:apiModel,
      ...(asr ? {speechFormat:'verbose_json',speechLanguage:'zh'} : {prompt:'春天的花园里，几只小鸟正在唱歌。',
        ...(audioProviderMode==='inworld' ? {inworldVoice:'Mei',inworldSpeed:1} : {voxtralVoice:'voice_3142'}),
        ...(apiModel==='inworld-tts-2'?{inworldInstructions:'自然，轻松。'}:{})})},asr?['audio']:[],asr?'text':'audio',asr?'text':'audio-0'];
  }),
  [slug(contract.snap),'llm',snap,[],'text'],
  [slug(contract.snap)+'-image','llm',{...snap,decisionState:'Inspect the product photo.',
    snapQuestions:JSON.stringify({color:{type:'choice',instructions:'Dominant color?',criteria:{red:'Red',blue:'Blue'}}},null,2)},['image'],'text'],
  ...contract.embeddings.map(decisionModel=>[slug(decisionModel),'llm',{llmDecisionMode:true,decisionModel,embeddingInputMode:'lines',
    decisionState:'蓝色天空\n晴朗的蓝天\n热腾腾的面包'},[],'text']),
];
if (require.main === module) for (const row of cases) {
  fs.writeFileSync(path.join(__dirname,'../docs/workflows',row[0]+'.json'),JSON.stringify(fragment(row),null,2)+'\n');
}
module.exports = {cases,fragment};
