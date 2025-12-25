
// src/services/apiService.ts
import type { Playlist, Video } from '../types';

// Helper for making authenticated requests
const fetchAuthenticated = async (url: string, options: RequestInit = {}) => {
  const response = await fetch(url, { ...options, credentials: 'include' });
  if (!response.ok) {
    if (response.status === 401) {
        window.location.href = 'http://localhost:3001/auth/google';
    }
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  if (response.headers.get("Content-Length") === "0" || response.status === 204) {
    return { message: "Success" };
  }
  return response.json();
};

// --- API Calls ---

export const getMe = () => {
    return fetchAuthenticated('http://localhost:3001/auth/me');
};

export const logout = () => {
    return fetchAuthenticated('http://localhost:3001/auth/logout', { method: 'POST' });
};

export const getPlaylists = (): Promise<Playlist[]> => {
    return fetchAuthenticated('http://localhost:3001/api/playlists');
};

export const getVideos = (playlistId: string): Promise<Video[]> => {
    return fetchAuthenticated(`http://localhost:3001/api/playlists/${playlistId}/videos`);
};

export const syncData = () => {
    return fetchAuthenticated('http://localhost:3001/api/sync');
}

export const addPlaylist = (playlist: { title: string, description: string }): Promise<Playlist> => {
    return fetchAuthenticated('http://localhost:3001/api/playlists', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(playlist),
    });
};

export const addVideo = (playlistId: string, videoUrl: string): Promise<any> => {
    return fetchAuthenticated('http://localhost:3001/api/videos', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ playlistId, videoUrl }),
    });
};

export const deletePlaylist = (playlistId: string): Promise<any> => {
    return fetchAuthenticated(`http://localhost:3001/api/playlists/${playlistId}`, {
        method: 'DELETE',
    });
};

export const deleteVideo = (videoId: string): Promise<any> => {
    return fetchAuthenticated(`http://localhost:3001/api/videos/${videoId}`, {
        method: 'DELETE',
    });
};

export const touchPlaylist = (playlistId: string): Promise<any> => {
    return fetchAuthenticated(`http://localhost:3001/api/playlists/${playlistId}/touch`, {
        method: 'POST',
    });
};
