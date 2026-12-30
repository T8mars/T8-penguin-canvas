export const banana3Budget: typeof import('./banana3BudgetContract.json');
export type Banana3BudgetModel = 'zhenzhen-image-nb-3' | 'zhenzhen-image-nb-3-lowprice'
  | 'zhenzhen-image-nb-3-layer-decomposition' | 'zhenzhen-image-nb-3-layer-decomposition-lowprice';
export function banana3Ratios(model: string): string[];
export function isBanana3Layers(model: string): boolean;
export function isBanana3Budget(model: string): boolean;
export function buildBanana3Budget(request: Record<string, unknown>): { payload: Record<string, any>; images: string[] };
export function readBanana3Layers(content: unknown): { urls: string[]; layers?: Array<{ zindex: number; url: string }> };
