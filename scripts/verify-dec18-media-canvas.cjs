'use strict';
// Real Electron + fresh temporary project. Only external Provider and CDN are stubbed.
const fs=require('node:fs'),p=require('node:path'),os=require('node:os'),net=require('node:net'),a=require('node:assert/strict'),crypto=require('node:crypto'),cp=require('node:child_process');
const {cases,fragment:makeFragment}=require('./generate-dec18-media-workflows.cjs');
const {withDeadline}=require('./history-acceptance-safety.cjs');
const spec=require('../backend/src/shared/dec18MediaContract.json');
const root=p.resolve(__dirname,'..'), sleep=ms=>new Promise(r=>setTimeout(r,ms));
const selected=cases;
async function port(){const s=net.createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const v=s.address().port;await new Promise(r=>s.close(r));return v;}
async function child(){
 const scratch=process.env.T8_DEC18_SCRATCH;
 a.equal(p.dirname(p.resolve(scratch)),p.resolve(os.tmpdir()));a.match(p.basename(scratch),/^t8-dec18-/);
 const {app,BrowserWindow,session}=require('electron');
 app.setPath('userData',p.join(scratch,'profile'));app.setPath('sessionData',p.join(scratch,'profile'));app.disableHardwareAcceleration();app.on('window-all-closed',()=>{});
 const cfg=require('../backend/src/config');a.ok(p.resolve(cfg.PROJECT_DB_FILE).startsWith(p.resolve(scratch)+p.sep));
 for(const dir of [cfg.INPUT_DIR,cfg.OUTPUT_DIR,cfg.THUMBNAILS_DIR,p.dirname(cfg.SETTINGS_FILE)])fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(cfg.SETTINGS_FILE,JSON.stringify({zhenzhenSd2ApiKey:'dec18-fixture-key'}));
 const sharp=require('sharp'), picture=await sharp({create:{width:384,height:384,channels:3,background:'blue'}}).png().toBuffer();
 fs.writeFileSync(p.join(scratch,'image.png'),picture);
 const ffmpeg=p.join(root,'tools','ffmpeg-runtime','ffmpeg.exe');
 const fixtureFile=p.join(scratch,'source.mp4'), audioFile=p.join(scratch,'test.wav');
 cp.execFileSync(ffmpeg,['-v','error','-f','lavfi','-i','color=blue:s=384x384:r=12:d=3','-threads','1','-c:v','libx264','-pix_fmt','yuv420p',fixtureFile],{windowsHide:true});
 cp.execFileSync(ffmpeg,['-v','error','-f','lavfi','-i','sine=frequency=400:duration=1',audioFile],{windowsHide:true});
 const mp3=p.join(scratch,'test.mp3'),m4a=p.join(scratch,'test.m4a');
 cp.execFileSync(ffmpeg,['-v','error','-i',audioFile,'-c:a','libmp3lame',mp3],{windowsHide:true});
 cp.execFileSync(ffmpeg,['-v','error','-i',audioFile,'-c:a','libopus','-strict','experimental','-f','mp4',m4a],{windowsHide:true});
 const fixtures={png:picture,webp:await sharp(picture).webp().toBuffer(),mp4:fs.readFileSync(fixtureFile),wav:fs.readFileSync(audioFile),mp3:fs.readFileSync(mp3),m4a:fs.readFileSync(m4a)};
 const posts=[], tasks=new Map(), downloads=[];
 const persist=()=>fs.writeFileSync(p.join(scratch,'calls.json'),JSON.stringify({posts,downloads}));persist();
 const urls=(id,ext,n)=>Array.from({length:n},(_,i)=>'https://cdn.example.test/'+id+'-'+i+'.'+ext);
 const transport=async(url,init={})=>{
  a.ok(String(url).startsWith('https://api.seedance.nz/'));
  if(String(url).endsWith('/v1/files/upload')){
   const file=init.body.get('file');return Response.json({url:'https://input.example.test/'+crypto.createHash('sha256').update(Buffer.from(await file.arrayBuffer())).digest('hex')+(file.type.startsWith('image')?'.png':'.mp4')});
  }
  if(init.method==='POST'){
   const body=JSON.parse(init.body),id='task_dec18_'+(tasks.size+1);
   posts.push({id,body});tasks.set(id,body);persist();
   return String(url).includes('/music/')?Response.json({code:200,data:[{status:'submitted',task_id:id}]}):Response.json({task_id:id});
  }
  const id=String(url).split('/').at(-1),body=tasks.get(id);a.ok(body);
  if(body.model==='suno')return Response.json({code:200,data:{id,status:'completed',result:body.formats ? {files:body.formats.map(format=>({format,url:urls(id,format,1)[0]}))} : {music:urls(id,'mp3',2).map(audio_url=>({audio_url,duration:1}))}}});
  if(body.model===spec.muse.image)return Response.json({data:{model:body.model,status:'SUCCESS',content:{image_urls:urls(id,'webp',1)}}});
  return Response.json({model:body.model,status:'SUCCESS',result_url:urls(id,'mp4',1)[0]});
 };
 const provider=require('../backend/src/providers/seedanceNz');
 for(const method of ['submitImageTask','queryImageTask','submitDec06VideoTask','queryDec06VideoTask','submitSunoMusicTask','querySunoMusicTask']){
  const original=provider[method];provider[method]=(input,key,options)=>original(input,key,{...options,fetchImpl:transport,uploadIntervalMs:0,uploadCacheTtlMs:0});
 }
 require('../backend/src/utils/safeRemoteMediaFetch').safeRemoteMediaFetch=async(url,options)=>{
  a.equal(options.trustedProviderOutput,true);const ext=String(url).split('.').at(-1),buffer=fixtures[ext];a.ok(buffer);
  downloads.push(String(url).split('/').at(-1));persist();
  return {buffer,contentType:({mp4:'video/mp4',png:'image/png',wav:'audio/wav',mp3:'audio/mpeg',m4a:'audio/mp4',webp:'image/webp'})[ext],status:200,finalUrl:String(url)};
 };
 const db=require('../backend/src/services/projectRuntime').getProjectStorageRuntime(cfg).database;
 const project=require('../backend/src/collaboration/protocol').DEFAULT_PROJECT_ID;
 const nodes=[],edges=[];
 for(const [i,item] of selected.entries()){
  const fragment=makeFragment(item), x=(i%3)*630,y=Math.floor(i/3)*1750;
  for(const n of fragment.nodes.filter(n=>n.type!=='output')){
   const id=n.id==='generation'?'case'+i:'source'+i;
   nodes.push({...n,id,entityUid:crypto.randomUUID(),position:{x,y:y+(n.type==='upload'?-490:0)}});
   if(n.type==='upload')edges.push({id:'edge'+i,source:id,target:'case'+i});
  }
 }
 db.ensureCanvas(process.env.T8_DEC18_CANVAS,{nodes,edges},project);
 const backend=require('../backend/src/server');globalThis.dec18Backend=backend;await backend.serverStartPromise;await app.whenReady();
 const allowed=new Set([new URL(process.env.T8_DEC18_URL).origin,'http://127.0.0.1:'+process.env.PORT]);
 session.defaultSession.webRequest.onBeforeRequest((d,done)=>{const u=new URL(d.url);done({cancel:!allowed.has(u.origin)&&!['data:','blob:','devtools:'].includes(u.protocol)});});
 const win=new BrowserWindow({show:false,width:1600,height:1020,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});
 globalThis.dec18Window=win;await win.loadURL(process.env.T8_DEC18_URL);
}
async function main(){
 a.equal(process.env.T8_ACCEPTANCE_LOW_LOAD,'1');
 const budget=require('./history-low-load-memory.cjs').inspectHistoryMemoryBudget();
 const dep=name=>{try{return require.resolve(name);}catch{return require.resolve(p.join(process.env.T8_ACCEPTANCE_NODE_MODULES||'',name));}};
 const pw=require(dep('playwright')),loader=p.join(p.dirname(dep('playwright-core')),'lib/server/electron/loader.js');
 const scratch=fs.mkdtempSync(p.join(os.tmpdir(),'t8-dec18-')),proof=process.env.T8_DEC18_UI_EVIDENCE;
 a.ok(proof&&p.isAbsolute(proof));
 const canvas='dec18-'+crypto.randomUUID(), backendPort=await port(), collabPort=await port(), origin='http://127.0.0.1:'+backendPort;
 process.env.T8PC_DEV_BACKEND_ORIGIN=origin;process.env.T8_ENABLE_LOCAL_PRIVATE='0';
 const report={passed:false,budget,cases:[],errors:[],boundary:'Real Electron, temporary database, production frontend and backend, deterministic provider/CDN. No paid requests or installed client.'};
 const write=()=>fs.writeFileSync(proof,JSON.stringify(report,null,2)+'\n');
 const state=async id=>{const r=await fetch(origin+'/api/canvas/'+canvas);const b=await r.json();a.equal(b.success,true);return b.data.nodes.find(n=>n.id===id).data;};
 const calls=()=>JSON.parse(fs.readFileSync(p.join(scratch,'calls.json'),'utf8'));
 let vite,application,page,closed=false;
 const quit=async()=>{if(!application||closed)return;const wait=application.waitForEvent('close',{timeout:30000});void wait.catch(()=>{});await withDeadline(()=>application.evaluate(async({app})=>{globalThis.dec18Window?.destroy();await globalThis.dec18Backend.gracefulShutdown('dec18-ui-test');setTimeout(()=>app.quit(),0);}),20000,'owned shutdown');await wait;closed=true;};
 const until=async(fn,label)=>{const time=Date.now()+75000;while(Date.now()<time){if(report.errors.length)throw Error(report.errors[0]);if(await fn())return;await sleep(300);}throw Error(label);};
 try{
  const {createServer}=await import('vite');const {coldHistoryFileWatcherPlugin,prepareSerialHistoryWarmup}=require('./history-serial-warmup.cjs');
  vite=await createServer({root,configFile:p.join(root,'vite.config.ts'),cacheDir:p.join(scratch,'vite'),plugins:[coldHistoryFileWatcherPlugin()],server:{host:'127.0.0.1',port:0,preTransformRequests:false,hmr:false,watch:null}});
  const warmup=prepareSerialHistoryWarmup(vite);await vite.listen();await withDeadline(()=>warmup.run(msg=>console.log(msg)),180000,'serial Vite warmup');
  const env={...process.env,PORT:String(backendPort),HOST:'127.0.0.1',T8_COLLAB_PORT:String(collabPort),T8PC_PACKAGED:'0',T8_DEC18_SCRATCH:scratch,T8_DEC18_CANVAS:canvas,T8_DEC18_URL:'http://127.0.0.1:'+vite.httpServer.address().port,T8PC_DEV_DATA_ROOT:p.join(scratch,'storage'),T8PC_DEV_PROJECT_DB_STORAGE_PROFILE:'acceptance-small-v1',T8_COLLAB_MANAGEMENT_TOKEN:crypto.randomBytes(32).toString('hex'),ZCANVAS_INSTANCE_DIR:p.join(scratch,'registry'),T8_FIGMA_BRIDGE_AUTOSTART:'0',T8_ENABLE_LOCAL_PRIVATE:'0'};delete env.ELECTRON_RUN_AS_NODE;delete env.T8_SEEDANCE_TEST_KEY;
  application=await pw._electron.launch({executablePath:require('electron'),args:['--js-flags=--max-old-space-size=768','-r',loader,__filename,'--electron-child'],env,timeout:60000});
  application.on('close',()=>{closed=true;});page=await application.firstWindow();page.setDefaultTimeout(35000);page.on('pageerror',error=>report.errors.push(error.message));
  await page.addLocatorHandler(page.locator('.t8-startup-poster__close'),b=>b.click());
  const n=id=>page.locator('.react-flow__node[data-id="'+id+'"]');
  await n('case0').waitFor({timeout:120000});await page.evaluate(async()=> (await import('/src/i18n/index.ts')).default.changeLanguage('zh-CN'));
  const fit=async()=>{await page.locator('.react-flow__controls-fitview').first().click();await sleep(300);};await fit();
  const modal=page.getByTestId('run-preflight-modal');
  for(const [i,[name,type,media,fields]] of selected.entries()){
   const id='case'+i,node=n(id);
   console.log('running',name);
   if(media.length){
    const source=n('source'+i);
    await source.locator('input[type=file]').first().setInputFiles(p.join(scratch,media[0]==='image'?'image.png':'source.mp4'));
    await until(async()=>Boolean((await state('source'+i))[media[0]+'Url']),'source not uploaded '+name);
   }
   if(name===spec.suno.download) await node.locator('input[placeholder="粘贴来源 Suno task_id"]').fill(calls().posts[0].id);
   if(name==='suno-v6.1-wild')a.equal(await node.locator('select').filter({has:page.locator('option[value="v6.1"]')}).inputValue(),'v6.1-wild');
   if(fields.model===spec.erase.model){
    const ids=await node.locator('select').filter({has:page.locator('option[value="volc-subtitle-erase"]')}).locator('option').allTextContents();
    a.deepEqual(ids,['ltx-subtitle-watermark-remove','volc-subtitle-erase']);
    a.equal(await node.locator('select option[value="quality"]').count(),fields.volcEraseMode==='high_precision'?1:0);
   }
   const count=calls().posts.length;
   await node.getByRole('button',{name:name===spec.suno.download?'执行 下载音频':type==='audio'?'执行 音乐生成':type==='image'?'生成':fields.model===spec.erase.model?'开始去字幕':'生成视频',exact:true}).click();
   await until(async()=>{if(await modal.isVisible()){await modal.getByRole('button',{name:'确认并继续',exact:true}).click();return false;}
    const data=await state(id);if(data.status==='error')throw Error(name+': '+data.error);return data.status==='success'&&calls().posts.length===count+1;
   },name+' did not finish');
   const body=calls().posts.at(-1).body;
   a.equal(body.model,type==='audio'?'suno':type==='image'?fields.apiModel:fields.model);
   if(name==='suno-v6.1-wild')a.equal(body.version,'v6.1-wild');
   if(name===spec.suno.download){
    a.deepEqual(body.formats,spec.suno.formats);
    const data=await state(id);a.equal(data.sunoTaskRef,calls().posts[0].id);
    a.deepEqual(data.sunoDownloadResults.map(item=>item.format),spec.suno.formats);
    a.equal(await node.getByRole('link',{name:/下载 (MP3|M4A|WAV)/}).count(),3);
   }
   if(name===spec.muse.image){a.equal(body.resolution,'1K');a.equal(body.images.length,1);}
   if(name===spec.muse.video)a.deepEqual([body.duration,body.audio,body.generation_type,body.images.length],[4,true,'reference',1]);
   if(fields.model===spec.erase.model){
    a.equal(body.metadata.mode,fields.volcEraseMode);a.equal(typeof body.metadata.video_url,'string');
    a.equal('erase_type' in body.metadata,fields.volcEraseMode==='high_precision');
   }
   report.cases.push(name);write();
  }
  await quit();await vite.close();vite=null;report.passed=true;write();
 }catch(e){report.failure=String(e.stack).slice(0,3500);write();if(page&&!page.isClosed())try{await page.screenshot({path:proof+'.png'});}catch{}throw e;}
 finally{try{await quit();}catch(e){report.passed=false;report.shutdown=e.message;}await vite?.close();require('esbuild').stop();write();
 if(closed&&p.dirname(p.resolve(scratch))===p.resolve(os.tmpdir())&&p.basename(scratch).startsWith('t8-dec18-'))fs.rmSync(scratch,{recursive:true,force:true});}
}
const urlsForReport=id=>[0,1,2].map(i=>id+'-'+i+'.mp4');
if(process.argv.includes('--electron-child'))child().catch(e=>{console.error(e.stack);require('electron').app.exit(1);});
else if(require.main===module)main().catch(e=>{console.error(e.stack);process.exitCode=1;});
