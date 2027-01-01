import contract from '../../backend/src/shared/dec19MediaContract.json' with {type:'json'};
export const DEC19 = contract;
export const sd26Models = contract.sd.tiers.flatMap(tier => contract.sd.modes.map(mode => `${contract.sd.family}-${tier}-${mode}`)).concat(contract.sd.discount);
export const sd26LowpriceModels = [contract.sd.lowprice, contract.sd.flashLowprice];
export const dec19VideoModels = [...sd26Models, ...sd26LowpriceModels, contract.magi, contract.magi25];
export const sd26Profile = (model: string) => {
  if (!dec19VideoModels.includes(model)) return null;
  const lowprice = sd26LowpriceModels.includes(model);
  const discount = contract.sd.discount.includes(model), magi25 = model === contract.magi25;
  const magi = magi25 || model === contract.magi, flash = model.includes('-flash-'), global = model.includes('-global-');
  const mode = magi || lowprice ? 'reference' : model.split('-').at(-1);
  return { magi, discount, magi25, flash, global, lowprice, mode,
    images: magi25 ? 50 : mode === 't2v' ? 0 : mode === 'i2v' ? 2 : flash || magi ? 10 : 30,
    videos: magi25 ? 10 : mode === 't2v' || mode === 'i2v' ? 0 : flash || magi ? 5 : 10,
    audios: magi25 ? 10 : mode === 't2v' || mode === 'i2v' ? 0 : magi ? 3 : flash ? 5 : 10,
    ratios: mode === 'i2v' ? ['adaptive'] : discount || magi || lowprice ? contract.sd.ratios.slice(1) : contract.sd.ratios,
    resolutions: discount ? contract.sd.discountResolutions : magi ? ['1080p'] : global && flash ? contract.sd.globalFlashResolutions : flash || lowprice ? contract.sd.resolutions.slice(0,2)
      : global ? contract.sd.resolutions : contract.sd.resolutions.slice(0,3),
    durations: [...(global ? [-1] : []), ...Array.from({length:27},(_,i)=>i+4)],
    tasks: mode === 'multi' ? global ? contract.sd.tasks : contract.sd.tasks.slice(0,3) : [],
  };
};
export const sd26Kinds = (model: string): Array<'text'|'image'|'video'|'audio'> | null => {
  const p = sd26Profile(model);
  return p ? ['text', ...(p.images ? ['image' as const] : []), ...(p.videos ? ['video' as const] : []), ...(p.audios ? ['audio' as const] : [])] : null;
};
export const sd26Defaults = (model: string) => {
  const p = sd26Profile(model);
  return { duration: 5, ratio: p?.mode === 'i2v' ? 'adaptive' : '16:9', resolution: p?.resolutions[0] || '720p', sd26Task:'auto' };
};
