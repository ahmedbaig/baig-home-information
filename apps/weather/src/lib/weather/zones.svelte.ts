import { DEFAULT_ZONES, ZONE_CHOICES, ZONES_STORAGE_KEY } from '../constants';

function read(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(ZONES_STORAGE_KEY) ?? 'null');
    if (Array.isArray(value) && value.every((id) => typeof id === 'string')) return value;
  } catch {
    return DEFAULT_ZONES;
  }
  return DEFAULT_ZONES;
}

function write(ids: string[]): void {
  try {
    localStorage.setItem(ZONES_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    return;
  }
}

export class Zones {
  ids = $state<string[]>(read());
  readonly list = $derived(
    this.ids.map((id) => ZONE_CHOICES.find((zone) => zone.id === id) ?? { id, label: id })
  );
  readonly available = $derived(ZONE_CHOICES.filter((zone) => !this.ids.includes(zone.id)));

  add(id: string): void {
    if (this.ids.includes(id)) return;
    this.ids = [...this.ids, id];
    write(this.ids);
  }

  remove(id: string): void {
    this.ids = this.ids.filter((item) => item !== id);
    write(this.ids);
  }
}
