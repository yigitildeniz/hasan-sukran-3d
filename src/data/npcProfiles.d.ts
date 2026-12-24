export type NpcTimePhase = 'lesson' | 'recess' | 'evening' | 'night';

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
  greetings?: string[];
  timeGreetings?: Partial<Record<NpcTimePhase, string[]>>;
  personality: string;
}

export const NPC_PROFILES: Record<string, NpcProfile>;
export const DEFAULT_FALLBACK_REPLY: string;
export function getNpcProfile(id: string, name?: string, color?: string): NpcProfile;
export function pickNpcGreeting(profile: NpcProfile, phase?: NpcTimePhase): string;
