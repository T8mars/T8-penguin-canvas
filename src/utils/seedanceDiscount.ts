import contract from '../../backend/src/shared/seedanceDiscountContract.json';
import { createSeedanceDiscountContract } from '../../backend/src/shared/seedanceDiscountContract.mjs';
export const SEEDANCE_DISCOUNT = createSeedanceDiscountContract(contract);
export const seedanceDiscountSelection = (model: string) => ({ ratio: SEEDANCE_DISCOUNT.profile(model)?.defaultRatio ?? '16:9', duration: contract.defaults.duration, resolution: contract.defaults.resolution, generateAudio: true, returnLastFrame: false, seedance25Draft: false, seedance25ReferenceTaskType: 'auto' });
