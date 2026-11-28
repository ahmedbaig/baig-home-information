import type { ModuleContext, ModuleHandle } from '@dashboard/sdk';
import { mount as mountComponent, unmount as unmountComponent } from 'svelte';
import InformationModule from './lib/InformationModule.svelte';
import { moduleInfo } from './lib/constants';

export const id = moduleInfo.id;

export function mount(target: HTMLElement, ctx: ModuleContext): ModuleHandle {
  const instance = mountComponent(InformationModule, { target, props: { ctx } });
  return {
    unmount() {
      void unmountComponent(instance);
    }
  };
}
