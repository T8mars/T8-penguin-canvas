import { useEffect, useReducer, useState } from 'react';
import type { AdvancedProviderConfig } from '../types/canvas';
import { getComfyProviderBaseUrl } from '../utils/comfyuiApps';

type ComboOptions = Array<string | number>;
type Definitions = Record<string, Record<string, ComboOptions | null>>;
type DefinitionStatus = 'idle' | 'loading' | 'ready' | 'partial' | 'unavailable';
type Target = { nodeId?: string; fieldName?: string };

export function comfyComboClass(workflow: Record<string, any> | undefined, nodeId?: string): string {
  const classType = nodeId && workflow?.[nodeId]?.class_type;
  return typeof classType === 'string' ? classType : '';
}

export function useComfyuiCombos(
  provider: AdvancedProviderConfig | null | undefined,
  workflow: Record<string, any> | undefined,
  fields: readonly Target[],
) {
  const [revision, refresh] = useReducer((n: number) => n + 1, 0);
  const [result, setResult] = useState<{ key: string; status: DefinitionStatus; fields: Definitions }>();
  const providerId = provider?.protocol === 'comfyui' && provider.enabled ? provider.id : '';
  const baseUrl = providerId ? getComfyProviderBaseUrl(provider) : '';
  const targets = new Map<string, { classType: string; fieldName: string }>();
  for (const { nodeId, fieldName } of fields) {
    const classType = comfyComboClass(workflow, nodeId);
    if (classType && fieldName) targets.set(JSON.stringify([classType, fieldName]), { classType, fieldName });
  }
  const body = providerId && targets.size ? JSON.stringify({ providerId, targets: [...targets.values()] }) : '';
  const key = body ? JSON.stringify([baseUrl, body, revision]) : '';
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    let active = true;
    void (async () => {
      try {
        const res = await fetch('/api/proxy/external/comfyui/combos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body,
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('definitions unavailable');
        const { data } = await res.json();
        controller.signal.throwIfAborted();
        if (active) setResult({ key, status: data.status, fields: data.fields });
      } catch {
        if (active) setResult({ key, status: 'unavailable', fields: {} });
      } finally {
        clearTimeout(timer);
      }
    })();
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, body]);
  const current = key && result?.key === key ? result : undefined;
  return {
    status: current?.status ?? (key ? 'loading' as const : 'idle' as const),
    refresh,
    optionsFor(nodeId?: string, fieldName?: string) {
      const classType = comfyComboClass(workflow, nodeId);
      const definition = current?.fields && Object.hasOwn(current.fields, classType) ? current.fields[classType] : undefined;
      return fieldName && definition && Object.hasOwn(definition, fieldName) ? definition[fieldName] : undefined;
    },
  };
}
