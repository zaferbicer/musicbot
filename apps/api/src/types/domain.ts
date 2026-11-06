export type Visibility = 'public' | 'private';
export type Role = 'owner' | 'admin' | 'member';
export type MediaProvider = 'youtube' | 'mp4';

export interface JwtUser {
  id: string;
  username: string;
}

export interface PlaybackState {
  roomId: string;
  isPlaying: boolean;
  positionSeconds: number;
  mediaUrl: string;
  mediaProvider: MediaProvider;
  updatedAt: number;
  updatedBy: string;
}

export interface VoiceSignalPayload {
  roomId: string;
  targetUserId?: string;
  description?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}
