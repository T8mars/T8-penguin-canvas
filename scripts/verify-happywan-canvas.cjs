'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),net=require('node:net');
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const { generatedWorkflows }=require('./generate-happywan-workflows.cjs');
const { withDeadline }=require('./history-acceptance-safety.cjs');
const root=path.resolve(__dirname,'..');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const projectId=require('../backend/src/collaboration/protocol').DEFAULT_PROJECT_ID;
const cases=generatedWorkflows().filter(item=>['happywan-standard-t2v','happywan-global-prime-i2v','happywan-prime-r2v','happywan-prime-r2v-edit','happywan-prime-r2v-extend'].includes(item.title));
async function port(){const s=net.createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const p=s.address().port;await new Promise(r=>s.close(r));return p;}
async function child(){
 const scratch=path.resolve(process.env.T8_HAPPYWAN_SCRATCH);
 assert.equal(path.dirname(scratch),path.resolve(os.tmpdir()));assert.ok(path.basename(scratch).startsWith('t8-happywan-canvas-'));
 const {app,BrowserWindow,session}=require('electron');
 app.setPath('userData',path.join(scratch,'profile'));app.setPath('sessionData',path.join(scratch,'profile'));app.disableHardwareAcceleration();app.on('window-all-closed',()=>{});
 const cfg=require('../backend/src/config');assert.ok(path.resolve(cfg.PROJECT_DB_FILE).startsWith(scratch+path.sep));
 for(const dir of [cfg.INPUT_DIR,cfg.OUTPUT_DIR,cfg.THUMBNAILS_DIR,path.dirname(cfg.SETTINGS_FILE)])fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(cfg.SETTINGS_FILE,JSON.stringify({zhenzhenSd2ApiKey:'happywan-test-fixture-key'}));
 await require('sharp')({create:{width:512,height:512,channels:3,background:'teal'}}).png().toFile(path.join(scratch,'view.png'));
 const ffmpeg=require('../backend/src/providers/llmMedia').resolveBundledFfmpeg();
 const exec=(args)=>require('node:child_process').execFileSync(ffmpeg,['-v','error','-threads','1','-filter_threads','1','-y',...args],{windowsHide:true,timeout:60000});
 const source=path.join(scratch,'source.mp4');
 exec(['-f','lavfi','-i','color=c=teal:s=320x192:r=24:d=3','-c:v','libx264','-threads','1',source]);
 exec(['-f','lavfi','-i','sine=frequency=440:duration=3','-c:a','pcm_s16le',path.join(scratch,'tone.wav')]);
 const video=fs.readFileSync(source);
 const tasks=new Map(), stats={posts:[],gets:0,uploads:0,downloads:0};const persist=()=>{const f=path.join(scratch,'stats.json');fs.writeFileSync(f+'.tmp',JSON.stringify(stats));fs.renameSync(f+'.tmp',f);};persist();
 const transport=async(url,init={})=>{
   assert.ok(String(url).startsWith('https://api.seedance.nz/'));
   if(String(url).endsWith('/v1/files/upload')){stats.uploads++;persist();return Response.json({url:'https://happywan.example/material-'+stats.uploads});}
   if(init.method==='POST'){assert.ok(String(url).endsWith('/v1/video/generations'));const payload=JSON.parse(init.body);const id='fixture-'+(tasks.size+1);tasks.set(id,payload);stats.posts.push(payload);persist();return Response.json({task_id:id});}
   const id=String(url).split('/').at(-1),payload=tasks.get(id);assert.ok(payload);stats.gets++;persist();return Response.json({data:{model:payload.model,status:'SUCCESS',result_url:'https://happywan.example/'+id+'.mp4'}});
 };
 const provider=require('../backend/src/providers/seedanceNz');
 for(const key of ['submitHappyWanVideoTask','queryHappyWanVideoTask']){const delegate=provider[key];provider[key]=(request,credential,options)=>delegate(request,credential,{...options,fetchImpl:transport,uploadIntervalMs:0});}
 require('../backend/src/utils/safeRemoteMediaFetch').safeRemoteMediaFetch=async(url,opts)=>{assert.ok(String(url).startsWith('https://happywan.example/'));assert.equal(opts.trustedProviderOutput,true);stats.downloads++;persist();return {buffer:video,contentType:'video/mp4',finalUrl:String(url),status:200};};
 const db=require('../backend/src/services/projectRuntime').getProjectStorageRuntime(cfg).database;
 const nodes=[],edges=[];
 for(const [i,workflow] of cases.entries()){
   for(const entry of workflow.nodes) nodes.push({...entry,id:i+'-'+entry.id,entityUid:crypto.randomUUID(),position:{x:entry.position.x+i*1100,y:entry.position.y}});
   for(const entry of workflow.edges) edges.push({...entry,id:i+'-'+entry.id,source:i+'-'+entry.source,target:i+'-'+entry.target});
 }
 db.ensureCanvas(process.env.T8_HAPPYWAN_CANVAS,{nodes,edges},projectId);
 const backend=require('../backend/src/server');globalThis.happyWanBackend=backend;await backend.serverStartPromise;await app.whenReady();
 const allow=new Set([new URL(process.env.T8_HAPPYWAN_URL).origin,'http://127.0.0.1:'+process.env.PORT]);
 session.defaultSession.webRequest.onBeforeRequest((details,done)=>{const u=new URL(details.url);done({cancel:!allow.has(u.origin)&&!['data:','blob:','devtools:'].includes(u.protocol)});});
 const win=new BrowserWindow({show:false,width:1400,height:1000,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});globalThis.happyWanWindow=win;await win.loadURL(process.env.T8_HAPPYWAN_URL);
}
async function main(){
 assert.equal(process.env.T8_ACCEPTANCE_LOW_LOAD,'1','Use the low-load runner, Mode HappyWanCanvas');
 const budget=require('./history-low-load-memory.cjs').inspectHistoryMemoryBudget();
 const dep=name=>{try{return require.resolve(name);}catch{return require.resolve(path.join(process.env.T8_ACCEPTANCE_NODE_MODULES||'',name));}};
 const pw=require(dep('playwright')), loader=path.join(path.dirname(dep('playwright-core')),'lib/server/electron/loader.js');
 const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'t8-happywan-canvas-'));
 const proof=process.env.T8_HAPPYWAN_UI_EVIDENCE;
 assert.ok(proof && path.isAbsolute(proof));
 const canvasId='happywan-'+crypto.randomUUID(), backendPort=await port(), collabPort=await port(), origin='http://127.0.0.1:'+backendPort;
 process.env.T8PC_DEV_BACKEND_ORIGIN=origin;process.env.T8_ENABLE_LOCAL_PRIVATE='0';
 const report={passed:false,budget,cases:[],errors:[],boundary:'Actual Electron, temporary DB and production routes with deterministic upstream; no paid calls.'};
 const write=()=>fs.writeFileSync(proof,JSON.stringify(report,null,2)+'\n');
 const read=async()=>{const r=await fetch(origin+'/api/canvas/'+canvasId);const b=await r.json();assert.equal(b.success,true);return b.data;};
 const saved=async id=>(await read()).nodes.find(n=>n.id===id)?.data;
 const until=async(fn,name)=>{const stop=Date.now()+120000;while(Date.now()<stop){if(report.errors.length)throw Error(report.errors.join('\n'));if(await fn())return;await delay(250);}throw Error(name);};
 let vite,application,page,closed=false;
 const quit=async()=>{if(!application||closed)return;const wait=application.waitForEvent('close',{timeout:30000});void wait.catch(()=>{});await withDeadline(()=>application.evaluate(async({app})=>{globalThis.happyWanWindow?.destroy();await globalThis.happyWanBackend.gracefulShutdown('happywan-test');setTimeout(()=>app.quit(),0);}),20000,'owned shutdown');await wait;closed=true;};
 try{
   const {createServer}=await import('vite');const {coldHistoryFileWatcherPlugin,prepareSerialHistoryWarmup}=require('./history-serial-warmup.cjs');
   vite=await createServer({root,configFile:path.join(root,'vite.config.ts'),cacheDir:path.join(scratch,'vite'),plugins:[coldHistoryFileWatcherPlugin()],server:{host:'127.0.0.1',port:0,preTransformRequests:false,hmr:false,watch:null}});
   const warmup=prepareSerialHistoryWarmup(vite);await vite.listen();await withDeadline(()=>warmup.run(s=>console.log(s)),180000,'serial Vite warmup');
   const env={...process.env,PORT:String(backendPort),HOST:'127.0.0.1',T8_COLLAB_PORT:String(collabPort),T8PC_PACKAGED:'0',T8_HAPPYWAN_SCRATCH:scratch,T8_HAPPYWAN_CANVAS:canvasId,T8_HAPPYWAN_URL:'http://127.0.0.1:'+vite.httpServer.address().port,T8PC_DEV_DATA_ROOT:path.join(scratch,'storage'),T8PC_DEV_PROJECT_DB_STORAGE_PROFILE:'acceptance-small-v1',T8_COLLAB_MANAGEMENT_TOKEN:crypto.randomBytes(32).toString('hex'),ZCANVAS_INSTANCE_DIR:path.join(scratch,'registry'),T8_FIGMA_BRIDGE_AUTOSTART:'0',T8_ENABLE_LOCAL_PRIVATE:'0'};delete env.ELECTRON_RUN_AS_NODE;
   application=await pw._electron.launch({executablePath:require('electron'),args:['--js-flags=--max-old-space-size=768','-r',loader,__filename,'--electron-child'],env,timeout:60000});application.on('close',()=>{closed=true;});
   page=await application.firstWindow();page.setDefaultTimeout(25000);page.on('pageerror',error=>report.errors.push(error.message));
   await page.addLocatorHandler(page.locator('.t8-startup-poster__close'),b=>b.click());
   const n=id=>page.locator('.react-flow__node[data-id="'+id+'"]');
   await n('0-generate').waitFor({timeout:120000});await page.evaluate(async()=> (await import('/src/i18n/index.ts')).default.changeLanguage('zh-CN'));
   await page.evaluate(()=>{window.__happyWanRequests=[];window.addEventListener('t8:canvas-node-run-request',event=>{const d=event.detail,record={nodeId:d.nodeId};window.__happyWanRequests.push(record);const prior=d.onSettled;d.onSettled=outcome=>{record.outcome=outcome;prior?.(outcome);};},{capture:true});});
   const stats=()=>JSON.parse(fs.readFileSync(path.join(scratch,'stats.json'),'utf8'));
   for(const [i,workflow] of cases.entries()){
     const id=i+'-generate';const config=workflow.nodes.find(entry=>entry.type==='video').data;
     await page.locator('.react-flow__controls-fitview').first().click();
     for(const entry of workflow.nodes.filter(entry=>entry.type==='upload')){
       const inputId=i+'-'+entry.id,kind=entry.data.uploadType;const file={image:'view.png',video:'source.mp4',audio:'tone.wav'}[kind];
       await n(inputId).locator('input[type=file]').first().setInputFiles(path.join(scratch,file));
       await until(async()=>Boolean((await saved(inputId))?.[kind+'Url']),'upload missing '+inputId);
     }
     assert.equal(await n(id).locator('option[value="happywan"]').count(),1);
     assert.equal(await n(id).locator('[data-happywan-controls]').count(),1);
     const count=stats().posts.length, seen=await page.evaluate(()=>window.__happyWanRequests.length);
     await n(id).getByRole('button',{name:'生成视频',exact:true}).click();
     await until(async()=>{const modal=page.getByTestId('run-preflight-modal');if(await modal.isVisible()){await modal.getByRole('button',{name:'确认并继续',exact:true}).click();return false;}const x=await page.evaluate(index=>window.__happyWanRequests[index],seen);if(x?.outcome?.accepted===false)throw Error(x.outcome.error);return x?.outcome?.accepted===true;},'run not accepted '+id);
     await until(async()=>{const x=await saved(id);if(['error','failed'].includes(x?.status))throw Error(x.error);return ['success','completed'].includes(x?.status)&&stats().posts.length===count+1;},'run incomplete '+id);
     const payload=stats().posts.at(-1);
     assert.equal(payload.model,config.model);assert.equal(payload.metadata.reference_task_type,config.happyWanOperation);
     if(config.happyWanOperation==='edit'){assert.equal(payload.seconds,undefined);assert.equal(payload.metadata.duration,-1);}
     if(config.model.endsWith('-i2v'))assert.equal(payload.images.length,2);
     if(config.happyWanOperation==='reference'){assert.equal(payload.images.length,1);assert.equal(payload.metadata.video_url.length,1);assert.equal(payload.metadata.audio_urls.length,1);}
     report.cases.push(workflow.title);console.log('Passed '+workflow.title);write();
   }
   await page.reload();await n('0-generate').waitFor({timeout:120000});
   for(const [i,flow] of cases.entries())assert.equal((await saved(i+'-generate')).model,flow.nodes.find(entry=>entry.type==='video').data.model);
   report.stats={...stats(),posts:stats().posts.length};assert.equal(report.stats.posts,cases.length);assert.equal(report.stats.gets,cases.length);assert.equal(report.stats.downloads,cases.length);
   await quit();await vite.close();vite=null;report.passed=true;write();
 }catch(e){report.failure=String(e.stack).slice(0,4000);write();throw e;}
 finally{try{await quit();}catch(e){report.shutdownFailure=e.message;report.passed=false;}await vite?.close();require('esbuild').stop();write();
   if(closed&&path.dirname(path.resolve(scratch))===path.resolve(os.tmpdir())&&path.basename(scratch).startsWith('t8-happywan-canvas-'))fs.rmSync(scratch,{recursive:true,force:true});
 }
}
if(process.argv.includes('--electron-child'))child().catch(error=>{console.error(error.stack);require('electron').app.exit(1);});
else if(require.main===module)main().catch(error=>{console.error(error.stack);process.exitCode=1;});
