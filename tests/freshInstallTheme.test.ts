import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';

test('Electron chooses the new theme only for fresh owned packaged profiles and leaves old data untouched', () => {
  const src = fs.readFileSync(new URL('../electron/main.cjs',import.meta.url),'utf8');
  const readStart=src.indexOf('function isEmptyThemeProfile('), readEnd=src.indexOf('const emptyThemeProfileAtStartup',readStart);
  const start=src.indexOf('function firstInstallThemeFlag('), end=src.indexOf('const freshInstallTechDark',start);
  assert.ok(readStart>=0 && readEnd>readStart && start>readEnd && end>start);
  assert.ok(src.indexOf('const emptyThemeProfileAtStartup') < src.indexOf('app.requestSingleInstanceLock()'));
  const {isEmptyThemeProfile:snapshot,firstInstallThemeFlag:choose} = vm.runInNewContext(`${src.slice(readStart,readEnd)}${src.slice(start,end)};({isEmptyThemeProfile,firstInstallThemeFlag})`,{fs,path});
  const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'t8-new-theme-'));
  try {
    const fresh=path.join(scratch,'fresh'), old=path.join(scratch,'old'), dev=path.join(scratch,'dev'), lockOnly=path.join(scratch,'old-lock');
    fs.mkdirSync(old);
    fs.mkdirSync(path.join(old,'Local Storage'));
    fs.writeFileSync(path.join(old,'Preferences'),'old-profile');
    assert.equal(choose(old,true,true,snapshot(old,true)),false);
    assert.equal(fs.readFileSync(path.join(old,'Preferences'),'utf8'),'old-profile');
    assert.equal(fs.existsSync(path.join(old,'t8-first-install-theme')),false);
    assert.equal(choose(dev,false,true,snapshot(dev,false)),false);
    const wasEmpty=snapshot(fresh,true);
    assert.equal(wasEmpty,true);
    fs.mkdirSync(fresh);
    fs.writeFileSync(path.join(fresh,'lockfile'),'');
    assert.equal(choose(fresh,true,false,wasEmpty),false);
    assert.equal(fs.existsSync(path.join(fresh,'t8-first-install-theme')),false);
    assert.equal(choose(fresh,true,true,wasEmpty),true);
    fs.mkdirSync(path.join(fresh,'Local Storage'));
    assert.equal(choose(fresh,true,true,snapshot(fresh,true)),true);
    fs.mkdirSync(lockOnly);
    fs.writeFileSync(path.join(lockOnly,'lockfile'),'');
    assert.equal(choose(lockOnly,true,true,snapshot(lockOnly,true)),false);
  } finally {
    assert.equal(path.dirname(path.resolve(scratch)),path.resolve(os.tmpdir()));
    assert.match(path.basename(scratch),/^t8-new-theme-/);
    fs.rmSync(scratch,{recursive:true,force:true});
  }
});

test('production renderer adopts tech-dark on fresh install only, while saved themes always win', async () => {
  const environment=['window','localStorage'] as const;
  const before=environment.map(key=>Object.getOwnPropertyDescriptor(globalThis,key));
  const stateKey='t8-canvas-theme';
  async function hydrate(variant:string,fresh:boolean,saved?:Record<string,unknown>) {
    const records=new Map<string,string>();
    if(saved)records.set(stateKey,JSON.stringify({state:saved,version:0}));
    const storage={getItem:(k:string)=>records.get(k)??null,setItem:(k:string,v:string)=>records.set(k,v),removeItem:(k:string)=>records.delete(k)};
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage});
    Object.defineProperty(globalThis,'window',{configurable:true,value:{t8pc:{freshInstallTechDark:fresh},localStorage:storage}});
    const url=new URL('../src/stores/theme.ts',import.meta.url);
    url.searchParams.set('case',variant);
    const {useThemeStore}=await import(url.href);
    await useThemeStore.persist.rehydrate();
    const {templateId,theme,style}=useThemeStore.getState();
    return [templateId,theme,style];
  }
  try {
    assert.deepEqual(await hydrate('fresh',true),['tech-default','dark','tech']);
    assert.deepEqual(await hydrate('upgrade-unset',false),['pixel-candy','light','pixel']);
    assert.deepEqual(await hydrate('upgrade-old',false,{templateId:'pixel-candy',theme:'dark',style:'pixel'}),['pixel-candy','dark','pixel']);
    assert.deepEqual(await hydrate('reopen-custom',true,{templateId:'my-stored-theme',theme:'light',style:'tech'}),['my-stored-theme','light','tech']);
    assert.deepEqual(await hydrate('legacy-no-id',false,{theme:'light',style:'tech'}),['tech-default','light','tech']);
  } finally {
    for(const [index,key] of environment.entries()){
      if(before[index])Object.defineProperty(globalThis,key,before[index]!);
      else Reflect.deleteProperty(globalThis,key);
    }
  }
});
