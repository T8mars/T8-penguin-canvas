'use strict';
// Real Electron + fresh temporary project. Only external Provider and CDN are stubbed.
const fs=require('node:fs'),p=require('node:path'),os=require('node:os'),net=require('node:net'),a=require('node:assert/strict'),crypto=require('node:crypto'),cp=require('node:child_process');
const {cases,fragment:makeFragment}=require('./generate-dec19-media-workflows.cjs');
const {withDeadline}=require('./history-acceptance-safety.cjs');
const spec=require('../backend/src/shared/dec19MediaContract.json');
const root=p.resolve(__dirname,'..'), sleep=ms=>new Promise(r=>setTimeout(r,ms));
const chosen=['seedance-2.6-flash-t2v','seedance-2.6-standard-t2v-video-node','seedance-2.6-global-edit',spec.magi,spec.magi+'-reference','stepfun-stepaudio-3-asr-max','stepfun-stepaudio-3-tts','zhenzhen-gm-decision-latest'];
const checkFlashLyria = process.env.T8_FLASH_LYRIA_ONLY === '1';
const check24 = process.env.T8_DEC24_ONLY === '1';
const media24 = require('../backend/src/shared/dec24MediaContract.json');
const selected=check24
 ? require('./generate-dec24-media-workflows.cjs').cases.filter(row=>!row[0].endsWith('-reference') && !row[0].endsWith('-image')
    && (!row[2].decisionModel || [media24.snap,media24.embeddings[0]].includes(row[2].decisionModel)))
 : checkFlashLyria
 ? require('./generate-flash-lyria-workflows.cjs').cases.filter(row=>row[3].length<=1)
 : process.env.T8_PWL_ONLY === '1'
 ? require('./generate-portrait-wonder-lowprice-workflows.cjs').cases
 : chosen.map(name=>cases.find(c=>c[0]===name));
async function port(){const s=net.createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const v=s.address().port;await new Promise(r=>s.close(r));return v;}
async function child(){
 const scratch=process.env.T8_DEC19_SCRATCH;
 a.equal(p.dirname(p.resolve(scratch)),p.resolve(os.tmpdir()));a.match(p.basename(scratch),/^t8-dec19-/);
 const {app,BrowserWindow,session}=require('electron');
 app.setPath('userData',p.join(scratch,'profile'));app.setPath('sessionData',p.join(scratch,'profile'));app.disableHardwareAcceleration();app.on('window-all-closed',()=>{});
 const cfg=require('../backend/src/config');a.ok(p.resolve(cfg.PROJECT_DB_FILE).startsWith(p.resolve(scratch)+p.sep));
 for(const dir of [cfg.INPUT_DIR,cfg.OUTPUT_DIR,cfg.THUMBNAILS_DIR,p.dirname(cfg.SETTINGS_FILE)])fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(cfg.SETTINGS_FILE,JSON.stringify({zhenzhenSd2ApiKey:'dec19-fixture-key'}));
 const sharp=require('sharp'), picture=await sharp({create:{width:384,height:384,channels:3,background:'blue'}}).png().toBuffer();
 fs.writeFileSync(p.join(scratch,'image.png'),picture);
 const ffmpeg=p.join(root,'tools','ffmpeg-runtime','ffmpeg.exe');
 const fixtureFile=p.join(scratch,'source.mp4'), audioFile=p.join(scratch,'test.wav');
 cp.execFileSync(ffmpeg,['-v','error','-f','lavfi','-i','color=blue:s=384x384:r=12:d=3','-threads','1','-c:v','libx264','-pix_fmt','yuv420p',fixtureFile],{windowsHide:true});
 cp.execFileSync(ffmpeg,['-v','error','-f','lavfi','-i','sine=frequency=400:duration=3',audioFile],{windowsHide:true});
 const fixtures={png:picture,mp4:fs.readFileSync(fixtureFile),wav:fs.readFileSync(audioFile)};
 const posts=[], tasks=new Map(), downloads=[];
 const persist=()=>fs.writeFileSync(p.join(scratch,'calls.json'),JSON.stringify({posts,downloads}));persist();
 const urls=(id,ext,n)=>Array.from({length:n},(_,i)=>'https://cdn.example.test/'+id+'-'+i+'.'+ext);
 const transport=async(url,init={})=>{
  a.ok(String(url).startsWith('https://api.seedance.nz/'));
  if(String(url).endsWith('/v1/files/upload')){
   const file=init.body.get('file');return Response.json({url:'https://input.example.test/'+crypto.createHash('sha256').update(Buffer.from(await file.arrayBuffer())).digest('hex')+(file.type.startsWith('image')?'.png':file.type.startsWith('audio')?'.wav':'.mp4')});
  }
  if(String(url).endsWith('/v1/audio/transcriptions')){
   a.ok(init.body.get('file').size);const body={model:init.body.get('model'),response_format:init.body.get('response_format')};
   posts.push({body});persist();return Response.json({text:'Local ASR transcript'});
  }
  if(init.method==='POST'){
   const body=JSON.parse(init.body),id='task_media_'+(tasks.size+1);
   posts.push({id,body});persist();
   if(String(url).endsWith('/v1/embeddings'))return Response.json({data:body.input.map((_,index)=>({index,embedding:[1,index+1]}))});
   if(body.model===media24.snap)return Response.json({answers:{team:{choice:'billing'},refund:{noul:true},urgency:{score:'low'}}});
   if(String(url).endsWith('/v1/decisions'))return Response.json({answers:{team:{choice:'billing',probabilities:{billing:.96,support:.04}}}});
   tasks.set(id,body);return Response.json({task_id:id});
  }
  const id=String(url).split('/').at(-1),body=tasks.get(id);a.ok(body);
  if(['comfyui-moss-krea2','comfyui-moss-portrait','comfyui-wonder-3.5'].includes(body.model))
   return Response.json({data:{model:body.model,status:'SUCCESS',content:{image_urls:urls(id,'png',1)}}});
  if(media24.tts.includes(body.model) || body.model===spec.tts.model || body.model===spec.lyria4.model)return Response.json({model:body.model,status:'SUCCESS',result_url:urls(id,'wav',1)[0]});
  if(body.metadata?.return_last_frame)return Response.json({model:body.model,status:'SUCCESS',data:{content:{video_url:urls(id,'mp4',1)[0],last_frame_url:urls(id,'png',1)[0]}}});
  return Response.json({model:body.model,status:'SUCCESS',result_url:urls(id,'mp4',1)[0]});
 };
 const provider=require('../backend/src/providers/seedanceNz');
 for(const method of ['submitH3TurboVideoTask','queryH3TurboVideoTask','submitUpscalerTask','queryUpscalerTask','submitImageTask','queryImageTask','submitDec06VideoTask','queryDec06VideoTask','submitAudioTask','queryAudioTask','transcribeAudio','decideStructured']){
  const original=provider[method];provider[method]=(input,key,options)=>original(input,key,{...options,fetchImpl:transport,uploadIntervalMs:0,uploadCacheTtlMs:0});
 }
 require('../backend/src/utils/safeRemoteMediaFetch').safeRemoteMediaFetch=async(url,options)=>{
  a.equal(options.trustedProviderOutput,true);const ext=String(url).split('.').at(-1),buffer=fixtures[ext];a.ok(buffer);
  downloads.push(String(url).split('/').at(-1));persist();
  return {buffer,contentType:({mp4:'video/mp4',png:'image/png',wav:'audio/wav'})[ext],status:200,finalUrl:String(url)};
 };
 const db=require('../backend/src/services/projectRuntime').getProjectStorageRuntime(cfg).database;
 const project=require('../backend/src/collaboration/protocol').DEFAULT_PROJECT_ID;
 const nodes=[],edges=[];
 for(const [i,item] of selected.entries()){
  const fragment=makeFragment(item), x=check24?(i%4)*1350:(i%3)*630,y=Math.floor(i/(check24?4:3))*1750;
  for(const n of fragment.nodes.filter(n=>n.type!=='output')){
   const id=n.id==='generation'?'case'+i:'source'+i;
   nodes.push({...n,id,entityUid:crypto.randomUUID(),position:{x,y:y+(n.type==='upload'?-490:0)}});
   if(n.type==='upload')edges.push({id:'edge'+i,source:id,target:'case'+i});
  }
 }
 db.ensureCanvas(process.env.T8_DEC19_CANVAS,{nodes,edges},project);
 const backend=require('../backend/src/server');globalThis.dec19Backend=backend;await backend.serverStartPromise;await app.whenReady();
 const allowed=new Set([new URL(process.env.T8_DEC19_URL).origin,'http://127.0.0.1:'+process.env.PORT]);
 session.defaultSession.webRequest.onBeforeRequest((d,done)=>{const u=new URL(d.url);done({cancel:!allowed.has(u.origin)&&!['data:','blob:','devtools:'].includes(u.protocol)});});
 const win=new BrowserWindow({show:false,width:1600,height:1020,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});
 globalThis.dec19Window=win;await win.loadURL(process.env.T8_DEC19_URL);
}
async function main(){
 a.equal(process.env.T8_ACCEPTANCE_LOW_LOAD,'1');
 const budget=require('./history-low-load-memory.cjs').inspectHistoryMemoryBudget();
 const dep=name=>{try{return require.resolve(name);}catch{return require.resolve(p.join(process.env.T8_ACCEPTANCE_NODE_MODULES||'',name));}};
 const pw=require(dep('playwright')),loader=p.join(p.dirname(dep('playwright-core')),'lib/server/electron/loader.js');
 const scratch=fs.mkdtempSync(p.join(os.tmpdir(),'t8-dec19-')),proof=process.env.T8_DEC19_UI_EVIDENCE;
 a.ok(proof&&p.isAbsolute(proof));
 const canvas='dec19-'+crypto.randomUUID(), backendPort=await port(), collabPort=await port(), origin='http://127.0.0.1:'+backendPort;
 process.env.T8PC_DEV_BACKEND_ORIGIN=origin;process.env.T8_ENABLE_LOCAL_PRIVATE='0';
 const report={passed:false,budget,cases:[],errors:[],boundary:'Real Electron, temporary database, production frontend and backend, deterministic provider/CDN. No paid requests or installed client.'};
 const write=()=>fs.writeFileSync(proof,JSON.stringify(report,null,2)+'\n');
 const state=async id=>{const r=await fetch(origin+'/api/canvas/'+canvas);const b=await r.json();a.equal(b.success,true);return b.data.nodes.find(n=>n.id===id).data;};
 const calls=()=>JSON.parse(fs.readFileSync(p.join(scratch,'calls.json'),'utf8'));
 let vite,application,page,closed=false;
 const quit=async()=>{if(!application||closed)return;const wait=application.waitForEvent('close',{timeout:30000});void wait.catch(()=>{});await withDeadline(()=>application.evaluate(async({app})=>{globalThis.dec19Window?.destroy();await globalThis.dec19Backend.gracefulShutdown('dec19-ui-test');setTimeout(()=>app.quit(),0);}),20000,'owned shutdown');await wait;closed=true;};
 const until=async(fn,label)=>{const time=Date.now()+75000;while(Date.now()<time){if(report.errors.length)throw Error(report.errors[0]);if(await fn())return;await sleep(300);}throw Error(label);};
 try{
  const {createServer}=await import('vite');const {coldHistoryFileWatcherPlugin,prepareSerialHistoryWarmup}=require('./history-serial-warmup.cjs');
  vite=await createServer({root,configFile:p.join(root,'vite.config.ts'),cacheDir:p.join(scratch,'vite'),plugins:[coldHistoryFileWatcherPlugin()],server:{host:'127.0.0.1',port:0,preTransformRequests:false,hmr:false,watch:null}});
  const warmup=prepareSerialHistoryWarmup(vite);await vite.listen();await withDeadline(()=>warmup.run(msg=>console.log(msg)),180000,'serial Vite warmup');
  const env={...process.env,PORT:String(backendPort),HOST:'127.0.0.1',T8_COLLAB_PORT:String(collabPort),T8PC_PACKAGED:'0',T8_DEC19_SCRATCH:scratch,T8_DEC19_CANVAS:canvas,T8_DEC19_URL:'http://127.0.0.1:'+vite.httpServer.address().port,T8PC_DEV_DATA_ROOT:p.join(scratch,'storage'),T8PC_DEV_PROJECT_DB_STORAGE_PROFILE:'acceptance-small-v1',T8_COLLAB_MANAGEMENT_TOKEN:crypto.randomBytes(32).toString('hex'),ZCANVAS_INSTANCE_DIR:p.join(scratch,'registry'),T8_FIGMA_BRIDGE_AUTOSTART:'0',T8_ENABLE_LOCAL_PRIVATE:'0'};delete env.ELECTRON_RUN_AS_NODE;delete env.T8_SEEDANCE_TEST_KEY;
  application=await pw._electron.launch({executablePath:require('electron'),args:['--js-flags=--max-old-space-size=768','-r',loader,__filename,'--electron-child'],env,timeout:60000});
  application.on('close',()=>{closed=true;});page=await application.firstWindow();page.setDefaultTimeout(35000);page.on('pageerror',error=>report.errors.push(error.message));
  await page.addLocatorHandler(page.locator('.t8-startup-poster__close'),b=>b.click());
  const n=id=>page.locator('.react-flow__node[data-id="'+id+'"]');
  await n('case0').waitFor({timeout:120000});await page.evaluate(async()=> (await import('/src/i18n/index.ts')).default.changeLanguage('zh-CN'));
  const fit=async()=>{await page.locator('.react-flow__controls-fitview').first().click();await sleep(300);};await fit();
  const modal=page.getByTestId('run-preflight-modal');
  for(const [i,[name,type,fields,media]] of selected.entries()){
   const id='case'+i,node=n(id);
   console.log('running',name);
   if (check24 || checkFlashLyria || process.env.T8_PWL_ONLY === '1') {
    const selector = value => node.locator('select').filter({has:page.locator('option[value="'+value+'"]')}).first();
    const choose = async (menu, value) => {
     await menu.selectOption({value});
     await until(async()=>await menu.inputValue()===value,'selection failed: '+value);
    };
    if(check24){
     if(type==='image'){
      const models=selector('comfyui-moss-krea2');await choose(models,'moss-image-jc');await choose(models,'comfyui-moss-krea2');
      const res=selector('4k');await choose(res,'4k');await choose(res,'1k');
      a.equal(await selector('3:4').locator('option').count(),5);
     }else if(type==='audio'){
      const models=selector(fields.apiModel);
      a.equal(await models.inputValue(),fields.apiModel);
      if(media24.asr.includes(fields.apiModel))a.equal(await selector('verbose_json').inputValue(),'verbose_json');
     }else if(type==='video'&&fields.model===media24.upscale){
      a.equal(await selector('20').inputValue(),'10');
     }else if(type==='video'){
      const res=selector('608p');await choose(res,'608p');await choose(res,'480p');
     }
    }else if(fields.lyriaModel===spec.lyria4.model){
     const model=selector(spec.lyria4.model);
     a.equal(await model.inputValue(),spec.lyria4.model);
     await choose(model,'flowmusic');
     await selector('flowmusic-generation').waitFor();
     await choose(model,spec.lyria4.model);
     a.equal(await selector('flowmusic-generation').count(),0);
     await until(async()=> (await state(id)).lyriaModel===spec.lyria4.model,'Lyria 4 setting not saved');
    }else if(name==='comfyui-moss-portrait'){
     const models=selector(name);
     await choose(models,'moss-image-jc');await choose(models,name);
     a.equal(await selector('3:4').inputValue(),'3:4');
     a.equal(await selector('2k').count(),0);
    }else if(name==='comfyui-wonder-3.5'){
     const family=selector('moss-image');
     a.equal(await family.locator('option[value="'+name+'"]').textContent(),'顶级图像放大');
     await choose(family,'moss-image');await choose(family,name);
     const res=selector('2k');
     await choose(res,'4k');await choose(res,'2k');
     a.equal(await selector('3:4').count(),0);
    }else if([spec.sd.lowprice,spec.sd.flashLowprice].includes(fields.model)){
     const models=selector(fields.model);
     await choose(models,'seedance-2.6-global-standard-multi');await choose(models,fields.model);
     const res=selector('720p'),seconds=selector('30'),ratio=selector('16:9');
     a.deepEqual(await res.locator('option').allTextContents(),['720p','1080p']);
     a.equal(await ratio.locator('option').count(),6);a.equal(await seconds.locator('option').count(),27);
     await choose(res,'1080p');await choose(res,'720p');await choose(seconds,'4');
     await until(async()=>{const d=await state(id);return d.model===fields.model&&d.duration===4&&d.resolution==='720p';},'video settings not persisted');
    }
   }
   if(media.length){
    const source=n('source'+i);
    await source.locator('input[type=file]').first().setInputFiles(p.join(scratch,media[0]==='image'?'image.png':media[0]==='audio'?'test.wav':'source.mp4'));
    await until(async()=>Boolean((await state('source'+i))[media[0]+'Url']),'source not uploaded '+name);
   }
   const count=calls().posts.length;
   await node.getByRole('button',{name:type==='image'?'生成':type==='llm'?(media24.embeddings.includes(fields.decisionModel)?'生成向量':'执行决策'):fields.apiModel===spec.asr||media24.asr.includes(fields.apiModel)?'开始转写':type==='audio'?'生成音频':fields.model===media24.upscale?'开始超分':'生成视频',exact:true}).click();
   await until(async()=>{if(await modal.isVisible()){await modal.getByRole('button',{name:'确认并继续',exact:true}).click();return false;}
    const data=await state(id);if(data.status==='error')throw Error(name+': '+data.error);return data.status==='success'&&calls().posts.length===count+1;
   },name+' did not finish');
   const body=calls().posts.at(-1).body;
   a.equal(body.model,fields.decisionModel||fields.apiModel||fields.model||spec.decision.model);
   if(name==='comfyui-moss-portrait')a.deepEqual(body,{model:name,prompt:fields.prompt,metadata:{ratio:'3:4'}});
   if(name==='comfyui-wonder-3.5'){
    a.equal(body.images.length,1);a.deepEqual(body,{model:name,images:body.images,metadata:{resolution:'2k'}});
   }
   if([spec.sd.lowprice,spec.sd.flashLowprice].includes(fields.model)){
    a.deepEqual(body.metadata,{resolution:'720p',ratio:'16:9'});a.equal(body.seconds,'4');
    a.equal(body.images?.length||0,media.length);
   }
   const data=await state(id);
   if(fields.lyriaModel===spec.lyria4.model){
    a.ok(data.audioUrl||data.audioUrls?.length);
    a.equal(data.apiModel,spec.lyria4.model);
    const expected={model:spec.lyria4.model,prompt:fields.prompt};
    if(media.length){
     a.equal(body.metadata.audio_urls.length,1);
     a.match(body.metadata.audio_urls[0],/^https:\/\/input\.example\.test\//);
     expected.metadata={audio_urls:body.metadata.audio_urls};
    }
    a.deepEqual(body,expected);
   }
   if(fields.sd26Task==='edit'){
    a.equal(body.seconds,undefined);a.equal(body.metadata.duration,-1);a.equal(body.metadata.omni_reference_task_type,'edit');
    a.equal(body.metadata.content[0].type,'video_url');a.ok(data.lastFrameUrl);
   }
   if(name===spec.magi+'-reference')a.equal(body.images.length,1);
   if(fields.apiModel===spec.asr){a.equal(body.response_format,'json');a.equal(data.transcript,'Local ASR transcript');}
   if(fields.apiModel===spec.tts.model){a.equal(body.metadata.speed,1);a.equal(body.metadata.voice,spec.tts.voices[0]);a.ok(data.audioUrl||data.audioUrls?.length);}
   if(media24.asr.includes(fields.apiModel))a.equal(data.transcript,'Local ASR transcript');
   if(media24.tts.includes(fields.apiModel))a.ok(data.audioUrl||data.audioUrls?.length);
   if(media24.embeddings.includes(fields.decisionModel))a.equal(JSON.parse(data.reply).vectors.length,3);
   else if(type==='llm'){a.match(body.state,/refund/);a.equal(data.decisionFirstChoice,'billing');}
   report.cases.push(name);write();
  }
  await quit();await vite.close();vite=null;report.passed=true;write();
 }catch(e){report.failure=String(e.stack).slice(0,3500);write();if(page&&!page.isClosed())try{await page.screenshot({path:proof+'.png'});}catch{}throw e;}
 finally{try{await quit();}catch(e){report.passed=false;report.shutdown=e.message;}await vite?.close();require('esbuild').stop();write();
 if(closed&&p.dirname(p.resolve(scratch))===p.resolve(os.tmpdir())&&p.basename(scratch).startsWith('t8-dec19-'))fs.rmSync(scratch,{recursive:true,force:true});}
}
if(process.argv.includes('--electron-child'))child().catch(e=>{console.error(e.stack);require('electron').app.exit(1);});
else if(require.main===module)main().catch(e=>{console.error(e.stack);process.exitCode=1;});
