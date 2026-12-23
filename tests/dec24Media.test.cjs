const test=require('node:test'),assert=require('node:assert/strict');
const media=require('../backend/src/providers/dec24Media');
const provider=require('../backend/src/providers/seedanceNz');
const {contract:c}=media;

test('ten embedding models use synchronous requests, no chat payload; order follows row index',async()=>{
  assert.equal(new Set(c.embeddings).size,10);
  for(const model of c.embeddings){
    const input=['first','second'];
    const output=await provider.decideStructured({model,input},'fixture',{fetchImpl:async(url,init)=>{
      assert.equal(url,'https://api.seedance.nz/v1/embeddings');
      assert.deepEqual(JSON.parse(init.body),{model,input});
      return Response.json({data:[{index:1,embedding:[0,1]},{index:0,embedding:[1,0]}]});
    }});
    assert.deepEqual(output.vectors,[[1,0],[0,1]]);
    assert.equal(output.dimensions,2);
  }
});
test('invalid or ambiguous embeddings fail closed',()=>{
  for(const input of [null,[],[''],[false],' ']) assert.throws(()=>media.buildEmbedding({model:c.embeddings[0],input}));
  for(const row of [{index:0,embedding:[0]},{index:2,embedding:[1]},{index:1,embedding:[]},{index:1,embedding:[Infinity]},{index:1,embedding:[0,1]}]){
    assert.throws(()=>media.embeddingResult({data:[{index:0,embedding:[1]},row]},{input:['a','b']}));
  }
});
test('SubQ does not flatten probability, score, or noul responses',async()=>{
  const model=c.snap, state='Handle order';
  const questions={team:{type:'choice',instructions:'Select',criteria:{a:'first',b:'second'}},refund:{type:'noul',instructions:'Refund?'},rank:{type:'score',instructions:'Rank',criteria:['low','high']}};
  const answers={team:{choice:'a',probabilities:{a:1,b:0}},refund:{noul:false},rank:{score:1,legend:['low','high']}};
  const result=await provider.decideStructured({model,state,questions},'fixture',{fetchImpl:async(url,init)=>{
    assert.ok(url.endsWith('/v1/decisions'));assert.deepEqual(JSON.parse(init.body),{model,state,questions});
    return Response.json({answers});
  }});
  assert.deepEqual(result.answers,answers);
  assert.throws(()=>media.buildSnap({model,state,questions,images:Array(17).fill('x')}));
  assert.throws(()=>media.buildSnap({model,state,questions:{a:{type:'noul',instructions:'?',criteria:[]}}}));
  assert.throws(()=>media.snapResult({answers:{}},{questions}));
});
test('speech catalog, instructions, length, speed and cross-provider voice guards',async()=>{
  assert.equal(Object.keys(c.voices.inworld).length,499);assert.equal(Object.keys(c.voices.voxtral).length,66);
  for (const model of c.tts){
    const req={model,prompt:'hi',speed:0.8,instructions:'gently'};
    const {payload}=await provider.buildAudioPayload(req,'fixture');
    const metadata=model===c.tts[2]?{voice:'voice_3142'}:{voice:'Mei',speed:0.8,...(model===c.tts[0]?{instructions:'gently'}:{})};
    assert.deepEqual(payload,{model,prompt:'hi',metadata});
    assert.throws(()=>media.buildSpeech({...req,prompt:'a'.repeat(model===c.tts[2]?5001:4001)}));
    assert.throws(()=>media.buildSpeech({...req,voice:model===c.tts[2]?'Mei':'voice_3142'}));
  }
  assert.throws(()=>media.buildSpeech({model:c.tts[0],prompt:'hello',speed:2}));
});
test('transcription rejects incompatible options pre-upload',async()=>{
  for(const model of c.asr){
    await assert.rejects(provider.transcribeAudio({model,audioUrl:'unused',responseFormat:'srt'},'fixture'),/settings/);
    await assert.rejects(provider.transcribeAudio({model,audioUrl:'unused',diarize:true},'fixture'),/settings/);
  }
});
test('Krea2 never routes to JC or accepts references and legacy ratios',async()=>{
  const req={model:'comfyui-moss-krea2',prompt:'sky'};
  const {payload}=await provider.buildImagePayload(req,'fixture');
  assert.deepEqual(payload,{...req,metadata:{ratio:'3:4',resolution:'1k'}});
  for(const fields of [{ratio:'2:3'},{resolution:'8k'},{images:['no']},{prompt:'a'.repeat(4001)}])
    await assert.rejects(provider.buildImagePayload({...req,...fields},'fixture'));
});
test('Aliyun bitrate, identity, query endpoint and video_url shape',async()=>{
  const model=c.upscale;
  for(const bitrate of [0,21,1.5,'10']) await assert.rejects(provider.buildUpscalerPayload({model,videos:['unused'],bitrate},'fixture'),/Mbps/);
  const fetchImpl=async(url,init)=>{
    assert.ok(url.endsWith('/v1/video/generations/fixture'));assert.equal(init.method,'GET');
    return Response.json({data:{status:'SUCCESS',model,content:{video_url:'https://example.test/result.mp4'}}});
  };
  const task=await provider.queryUpscalerTask('fixture','fixture',{model,fetchImpl});
  assert.equal(task.videoUrl,'https://example.test/result.mp4');
  assert.equal(task.status,'succeeded');
});
test('H3 drama seed and duration limits, audio tags and byte budget',async()=>{
  const model='minimax-h3-turbo/se-tudou-drama';
  const req={model,prompt:'boat',seconds:'3',resolution:'704p',ratio:'21:9',seed:0};
  const {payload}=await provider.buildH3TurboPayload(req,'fixture');
  assert.deepEqual(payload,{model,prompt:'boat',seconds:'3',metadata:{ratio:'21:9',resolution:'704p',seed:0}});
  for(const fields of [{seed:2147483648},{seconds:'16'},{images:Array(10).fill('unused')},{audios:Array(4).fill('unused')},{prompt:'<Audio 1>'},{prompt:'字'.repeat(3334)}])
    await assert.rejects(provider.buildH3TurboPayload({...req,...fields},'fixture'));
});
