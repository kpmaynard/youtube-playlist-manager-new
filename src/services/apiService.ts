
// src/services/apiService.ts
import type { Playlist, Video } from '../../types';

// Thrown only on a genuine 401 Unauthorized — not on network errors.
export class AuthError extends Error {
  constructor() {
    super('Not authenticated');
    this.name = 'AuthError';
  }
}

// Helper for making authenticated requests
const fetchAuthenticated = async (url: string, options: RequestInit = {}) => {
  const response = await fetch(url, { ...options, credentials: 'include' });
  if (response.status === 401) {
    throw new AuthError();
  }
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  if (response.headers.get("Content-Length") === "0" || response.status === 204) {
    return { message: "Success" };
  }
  return response.json();
};

// --- API Calls ---

export const getMe = () => {
    return fetchAuthenticated('/auth/me');
};

export const logout = () => {
    return fetchAuthenticated('/auth/logout', { method: 'POST' });
};

export const getLocalUser = (): Promise<{ available: boolean; user?: { id: string; displayName: string; email: string } }> => {
    return fetchAuthenticated('/auth/local-user');
};

export const loginAsLocalUser = (userId?: string): Promise<any> => {
    return fetchAuthenticated('/auth/local-login', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userId }),
    });
};

export const getPlaylists = (): Promise<Playlist[]> => {
    return fetchAuthenticated('/api/playlists');
};

export const getVideos = (playlistId: string): Promise<Video[]> => {
    return fetchAuthenticated(`/api/playlists/${playlistId}/videos`);
};

export const syncData = () => {
    return fetchAuthenticated('/api/sync');
};

export const addPlaylist = (playlist: { title: string, description: string }): Promise<Playlist> => {
    return fetchAuthenticated('/api/playlists', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(playlist),
    });
};

export const addVideo = (playlistId: string, videoUrl: string): Promise<any> => {
    return fetchAuthenticated('/api/videos', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ playlistId, videoUrl }),
    });
};

export const deletePlaylist = (playlistId: string): Promise<any> => {
    return fetchAuthenticated(`/api/playlists/${playlistId}`, {
        method: 'DELETE',
    });
};

export const deleteVideo = (videoId: string): Promise<any> => {
    return fetchAuthenticated(`/api/videos/${videoId}`, {
        method: 'DELETE',
    });
};

export const touchPlaylist = (playlistId: string): Promise<any> => {
    return fetchAuthenticated(`/api/playlists/${playlistId}/touch`, {
        method: 'POST',
    });
};
