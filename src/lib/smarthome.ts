/**
 * Arhitectură pentru integrarea ulterioară cu dispozitive smart home.
 * Fiecare adaptor implementează interfața SmartHomeAdapter și comunică printr-un server/punte proprie
 * (ex. Home Assistant în rețeaua locală), astfel încât tokenurile să nu fie stocate în aplicația web.
 */
export interface SmartDevice { id: string; name: string; kind: 'light' | 'thermostat' | 'sensor' | 'switch' | 'camera'; state: Record<string, unknown> }
export interface SmartHomeAdapter {
  id: string; name: string; desc: string;
  connect(config: Record<string, string>): Promise<void>;
  listDevices(): Promise<SmartDevice[]>;
  command(deviceId: string, action: string, payload?: unknown): Promise<void>;
}

const notConfigured = (): never => { throw new Error('Necesită configurare'); };

export const SMART_HOME_ADAPTERS: SmartHomeAdapter[] = [
  { id: 'homeassistant', name: 'Home Assistant', desc: 'REST API prin punte locală / Nabu Casa', connect: async () => notConfigured(), listDevices: async () => notConfigured(), command: async () => notConfigured() },
  { id: 'homekit', name: 'Apple Home (HomeKit)', desc: 'Necesită aplicație nativă iOS', connect: async () => notConfigured(), listDevices: async () => notConfigured(), command: async () => notConfigured() },
  { id: 'tuya', name: 'Tuya / Smart Life', desc: 'Cloud API prin server propriu', connect: async () => notConfigured(), listDevices: async () => notConfigured(), command: async () => notConfigured() },
  { id: 'shelly', name: 'Shelly', desc: 'API local sau Shelly Cloud', connect: async () => notConfigured(), listDevices: async () => notConfigured(), command: async () => notConfigured() },
];
