export interface NpcVoiceSettings {
  pitch: number;
  rate: number;
}

export interface NpcProfile {
  id: string;
  name: string;
  color: string;
  voice?: NpcVoiceSettings;
  greeting: string;
  personality: string;
}

export const NPC_PROFILES: Record<string, NpcProfile>;
export const DEFAULT_FALLBACK_REPLY: string;
export function getNpcProfile(id: string, name?: string, color?: string): NpcProfile;
