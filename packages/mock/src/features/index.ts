import type { MockFeature } from '../types.ts';
import { weatherFeature } from './weather.ts';

export function createFeatures(): MockFeature[] {
  return [weatherFeature()];
}
