'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),net=require('node:net');
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const spec=require('../backend/src/shared/banana3WorkshopContract.json');
const { withDeadline }=require('./history-acceptance-safety.cjs');
const root=path.resolve(__dirname,'..');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const projectId=require('../backend/src/collaboration/protocol').DEFAULT_PROJECT_ID;
async function port(){const s=net.createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const p=s.address().port;await new Promise(r=>s.close(r));return p;}
async function child(){
 const scratch=path.resolve(process.env.T8_BANANA3_SCRATCH);
 assert.equal(path.dirname(scratch),path.resolve(os.tmpdir()));assert.ok(path.basename(scratch).startsWith('t8-banana3-canvas-'));
 const {app,BrowserWindow,session}=require('electron');
 app.setPath('userData',path.join(scratch,'profile'));app.setPath('sessionData',path.join(scratch,'profile'));app.disableHardwareAcceleration();app.on('window-all-closed',()=>{});
 const cfg=require('../backend/src/config');assert.ok(path.resolve(cfg.PROJECT_DB_FILE).startsWith(scratch+path.sep));
 for(const dir of [cfg.INPUT_DIR,cfg.OUTPUT_DIR,cfg.THUMBNAILS_DIR,path.dirname(cfg.SETTINGS_FILE)])fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(cfg.SETTINGS_FILE,JSON.stringify({zhenzhenApiKey:'banana3-fixture-workshop',zhenzhenSd2ApiKey:'banana3-fixture-budget'}));
 const sharp=require('sharp'), files=[];
 for (const [i,color] of ['red','blue'].entries()) {
   const image=await sharp({create:{width:32,height:32,channels:3,background:color}}).png().toBuffer();
   fs.writeFileSync(path.join(scratch,color+'.png'),image); files[i]=image.toString('base64');
 }
 const posts=[], persist=()=>fs.writeFileSync(path.join(scratch,'stats.json'),JSON.stringify(posts)); persist();
 const originalFetch=globalThis.fetch;
 globalThis.fetch=async(url,init={})=>{
   const href=String(url);
   if (!href.startsWith('https://ai.t8star.org/')) return originalFetch(url,init);
   if (init.method!=='POST') return new Response('{}',{status:404});
   const route=new URL(href).pathname;
   if (![spec.generationsPath,spec.nativePath].includes(route)) return new Response('{}',{status:422});
   assert.equal(new Headers(init.headers).get('authorization'),'Bearer banana3-fixture-workshop');
   const body=JSON.parse(init.body), inline=body.contents?.[0]?.parts?.filter(part=>part.inlineData)??[];
   posts.push({ route, model:body.model, size:body.generationConfig?.imageConfig?.imageSize??body.image_size, references:inline.length }); persist();
   return Response.json(route===spec.nativePath
     ? {candidates:[{content:{parts:[{inlineData:{mimeType:'image/png',data:files[1]}}]}}]}
     : {data:[{b64_json:files[0]}]});
 };
 const db=require('../backend/src/services/projectRuntime').getProjectStorageRuntime(cfg).database;
 const node={id:'generate',type:'image',entityUid:crypto.randomUUID(),position:{x:0,y:0},data:{
   model:'gpt-image-2',apiModel:'zhenzhen-image-g2-t2i',imageBuiltinSource:'seedance-nz',providerSource:'zhenzhen',advancedProviderOpen:true,
   status:'idle',prompt:'A red shape and a blue shape',aspectRatio:'1:1',sizeLevel:'1K',reuseResult:false,
 }};
 db.ensureCanvas(process.env.T8_BANANA3_CANVAS,{nodes:[node],edges:[]},projectId);
 const backend=require('../backend/src/server');globalThis.banana3Backend=backend;await backend.serverStartPromise;await app.whenReady();
 const allow=new Set([new URL(process.env.T8_BANANA3_URL).origin,'http://127.0.0.1:'+process.env.PORT]);
 session.defaultSession.webRequest.onBeforeRequest((details,done)=>{const u=new URL(details.url);done({cancel:!allow.has(u.origin)&&!['data:','blob:','devtools:'].includes(u.protocol)});});
 const win=new BrowserWindow({show:false,width:1400,height:1000,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});globalThis.banana3Window=win;await win.loadURL(process.env.T8_BANANA3_URL);
}
async function main(){
 assert.equal(process.env.T8_ACCEPTANCE_LOW_LOAD,'1','Use the low-load runner, Mode Banana3Canvas');
 const budget=require('./history-low-load-memory.cjs').inspectHistoryMemoryBudget();
 const dep=name=>{try{return require.resolve(name);}catch{return require.resolve(path.join(process.env.T8_ACCEPTANCE_NODE_MODULES||'',name));}};
 const pw=require(dep('playwright')), loader=path.join(path.dirname(dep('playwright-core')),'lib/server/electron/loader.js');
 const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'t8-banana3-canvas-'));
 const proof=process.env.T8_BANANA3_UI_EVIDENCE;
 assert.ok(proof && path.isAbsolute(proof));
 const canvasId='banana3-'+crypto.randomUUID(), backendPort=await port(), collabPort=await port(), origin='http://127.0.0.1:'+backendPort;
 process.env.T8PC_DEV_BACKEND_ORIGIN=origin;process.env.T8_ENABLE_LOCAL_PRIVATE='0';
 const report={passed:false,budget,cases:[],errors:[],boundary:'Actual Electron, temporary DB and production routes with deterministic upstream; no paid calls.'};
 const write=()=>fs.writeFileSync(proof,JSON.stringify(report,null,2)+'\n');
 const read=async()=>{const r=await fetch(origin+'/api/canvas/'+canvasId);const b=await r.json();assert.equal(b.success,true);return b.data;};
 const saved=async id=>(await read()).nodes.find(n=>n.id===id)?.data;
 const until=async(fn,name)=>{const stop=Date.now()+120000;while(Date.now()<stop){if(report.errors.length)throw Error(report.errors.join('\n'));if(await fn())return;await delay(250);}throw Error(name);};
 let vite,application,page,closed=false;
 const quit=async()=>{if(!application||closed)return;const wait=application.waitForEvent('close',{timeout:30000});void wait.catch(()=>{});await withDeadline(()=>application.evaluate(async({app})=>{globalThis.banana3Window?.destroy();await globalThis.banana3Backend.gracefulShutdown('banana3-test');setTimeout(()=>app.quit(),0);}),20000,'owned shutdown');await wait;closed=true;};
 try{
   const {createServer}=await import('vite');const {coldHistoryFileWatcherPlugin,prepareSerialHistoryWarmup}=require('./history-serial-warmup.cjs');
   vite=await createServer({root,configFile:path.join(root,'vite.config.ts'),cacheDir:path.join(scratch,'vite'),plugins:[coldHistoryFileWatcherPlugin()],server:{host:'127.0.0.1',port:0,preTransformRequests:false,hmr:false,watch:null}});
   const warmup=prepareSerialHistoryWarmup(vite);await vite.listen();await withDeadline(()=>warmup.run(s=>console.log(s)),180000,'serial Vite warmup');
   const env={...process.env,PORT:String(backendPort),HOST:'127.0.0.1',T8_COLLAB_PORT:String(collabPort),T8PC_PACKAGED:'0',T8_BANANA3_SCRATCH:scratch,T8_BANANA3_CANVAS:canvasId,T8_BANANA3_URL:'http://127.0.0.1:'+vite.httpServer.address().port,T8PC_DEV_DATA_ROOT:path.join(scratch,'storage'),T8PC_DEV_PROJECT_DB_STORAGE_PROFILE:'acceptance-small-v1',T8_COLLAB_MANAGEMENT_TOKEN:crypto.randomBytes(32).toString('hex'),ZCANVAS_INSTANCE_DIR:path.join(scratch,'registry'),T8_FIGMA_BRIDGE_AUTOSTART:'0',T8_ENABLE_LOCAL_PRIVATE:'0'};delete env.ELECTRON_RUN_AS_NODE;
   application=await pw._electron.launch({executablePath:require('electron'),args:['--js-flags=--max-old-space-size=768','-r',loader,__filename,'--electron-child'],env,timeout:60000});application.on('close',()=>{closed=true;});
   page=await application.firstWindow();page.setDefaultTimeout(25000);page.on('pageerror',error=>report.errors.push(error.message));
   await page.addLocatorHandler(page.locator('.t8-startup-poster__close'),b=>b.click());
   const n=id=>page.locator('.react-flow__node[data-id="'+id+'"]');
   const node=n('generate');
   const family=node.locator('[data-image-model-family]');
   const select=(value)=>node.locator('select').filter({has:page.locator('option[value="'+value+'"]')});
   const ready=()=>family.waitFor({timeout:120000});
   await ready();await page.evaluate(async()=> (await import('/src/i18n/index.ts')).default.changeLanguage('zh-CN'));
   assert.equal(await family.locator('option[value="'+spec.family+'"]').count(),1);
   const platform=node.locator('select').filter({has:page.locator('option[value="builtin:seedance-nz"]')});
   await platform.selectOption('zhenzhen');await family.selectOption(spec.family);
   assert.equal((await family.locator('option:checked').textContent()).trim(),'香蕉3');
   const variant=select(spec.models.at(-1).id);
   for(const tier of spec.models) {
     await variant.selectOption(tier.id);
     await until(async()=>{const d=await saved('generate');return d?.apiModel===tier.id&&d?.sizeLevel===tier.size;},'selection not saved '+tier.id);
     assert.equal(await node.locator('select:disabled option:checked').textContent(),tier.size);
   }
   report.cases.push('Workshop-only family; four exact model options and locked tier controls persisted');write();
   const stats=()=>JSON.parse(fs.readFileSync(path.join(scratch,'stats.json'),'utf8'));
   const run=async(expected)=>{
     await page.locator('.react-flow__controls-fitview').first().click();
     const count=stats().length;
     await node.getByRole('button',{name:'生成',exact:true}).click();
     await until(async()=>{
       const modal=page.getByTestId('run-preflight-modal');
       if(await modal.isVisible()) { await modal.getByRole('button',{name:'确认并继续',exact:true}).click();return false; }
       const d=await saved('generate');
       if(d?.status==='error')throw Error(d.error);
       return d?.status==='success'&&stats().length===count+1&&d?.usedI2I===(expected.references>0);
     },'run missing '+expected.route);
     assert.deepEqual(stats().at(-1),expected);
   };
   assert.equal(await node.locator('option[value="4:1"]').count(),0);
   await run({route:spec.generationsPath,model:spec.models.at(-1).id,size:'8K',references:0});
   await node.locator('input[type=file]').first().setInputFiles(['red.png','blue.png'].map(filename=>path.join(scratch,filename)));
   await until(async()=>(await saved('generate'))?.referenceImages?.length===2,'two references not saved');
   assert.equal(await node.locator('option[value="4:1"]').count(),1);
   await run({route:spec.nativePath,size:'8K',references:2});
   report.cases.push('Actual canvas Generate uses Workshop JSON then native with two locally uploaded images');write();
   await page.reload();await ready();assert.equal(await family.inputValue(),spec.family);
   assert.equal(await variant.inputValue(),spec.models.at(-1).id);
   assert.equal((await saved('generate')).referenceImages.length,2);
   report.cases.push('Reload retains family, exact model and both references');report.stats=stats();assert.equal(report.stats.length,2);
   await quit();await vite.close();vite=null;report.passed=true;write();
 }catch(e){report.failure=String(e.stack).slice(0,4000);write();throw e;}
 finally{try{await quit();}catch(e){report.shutdownFailure=e.message;report.passed=false;}await vite?.close();require('esbuild').stop();write();
   if(closed&&path.dirname(path.resolve(scratch))===path.resolve(os.tmpdir())&&path.basename(scratch).startsWith('t8-banana3-canvas-'))fs.rmSync(scratch,{recursive:true,force:true});
 }
}
if(process.argv.includes('--electron-child'))child().catch(error=>{console.error(error.stack);require('electron').app.exit(1);});
else if(require.main===module)main().catch(error=>{console.error(error.stack);process.exitCode=1;});
