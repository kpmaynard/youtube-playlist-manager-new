
import { Timestamp } from 'firebase/firestore';

export interface Playlist {
  id: string;
  title: string;
  description: string;
  privacyStatus: 'public' | 'private' | 'unlisted';
  originalYouTubeId: string;
  createdAt: Timestamp;
  videoCount?: number;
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
}
