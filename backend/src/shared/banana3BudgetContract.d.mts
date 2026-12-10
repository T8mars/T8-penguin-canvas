export const banana3Budget: typeof import('./banana3BudgetContract.json');
export function isBanana3Layers(model: string): boolean;
export function isBanana3Budget(model: string): boolean;
export function buildBanana3Budget(request: Record<string, unknown>): { payload: Record<string, any>; images: string[] };
export function readBanana3Layers(content: unknown): { urls: string[]; layers?: Array<{ zindex: number; url: string }> };
