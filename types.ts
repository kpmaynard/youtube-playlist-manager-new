import { Timestamp } from 'firebase/firestore';

export interface User {
  id?: string;
  displayName?: string;
  email?: string;
  avatar_url?: string;
}

export interface Playlist {
  id: string;
  title: string;
  description: string;
  privacyStatus: 'public' | 'private' | 'unlisted';
  originalYouTubeId: string;
  createdAt: Timestamp;
  videoCount?: number;
  last_accessed_at?: string;
}

export interface Video {
  id: string;
  playlist_id: string;
  title: string;
  thumbnail_url: string;
  position: number;
  duration: string;
  video_id: string;
  channel_title: string;
  local_created_at?: string;
}
