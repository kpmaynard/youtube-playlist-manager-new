
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import type { User, Playlist, Video } from '../types';
import { getPlaylists, getVideos, syncData, addPlaylist, addVideo, deletePlaylist, deleteVideo, touchPlaylist } from '../src/services/apiService';
import Spinner from './Spinner';
import SortDropdown from './SortDropdown';

interface DashboardProps {
  user: User;
  onLogout: () => void;
}

const formatDuration = (isoDuration: string): string => {
  if (!isoDuration || !isoDuration.startsWith('PT')) return 'N/A';
  const match = isoDuration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 'N/A';
  const hours = match[1] ? parseInt(match[1], 10) : 0;
  const minutes = match[2] ? parseInt(match[2], 10) : 0;
  const seconds = match[3] ? parseInt(match[3], 10) : 0;

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

const Dashboard: React.FC<DashboardProps> = ({ user, onLogout }) => {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [selectedPlaylist, setSelectedPlaylist] = useState<Playlist | null>(null);
  const [videos, setVideos] = useState<Video[]>([]);
  const [loadingPlaylists, setLoadingPlaylists] = useState(true);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [playlistSearch, setPlaylistSearch] = useState('');
  const [videoSearch, setVideoSearch] = useState('');
  const [showAddPlaylistModal, setShowAddPlaylistModal] = useState(false);
  const [newPlaylistTitle, setNewPlaylistTitle] = useState('');
  const [newPlaylistDescription, setNewPlaylistDescription] = useState('');
  const [showAddVideoModal, setShowAddVideoModal] = useState(false);
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [playlistSort, setPlaylistSort] = useState('newest');
  const [videoSort, setVideoSort] = useState('newest');

  const fetchPlaylists = useCallback(async () => {
    setLoadingPlaylists(true);
    try {
      const fetchedPlaylists = await getPlaylists();
      setPlaylists(fetchedPlaylists);
    } catch (error) {
      console.error("Failed to fetch playlists:", error);
    } finally {
      setLoadingPlaylists(false);
    }
  }, []);

  const fetchVideos = useCallback(async () => {
    if (selectedPlaylist) {
      setLoadingVideos(true);
      setVideos([]);
      try {
        const fetchedVideos = await getVideos(selectedPlaylist.id);
        setVideos(fetchedVideos);
      } catch (error) {
        console.error("Failed to fetch videos:", error);
      } finally {
        setLoadingVideos(false);
      }
    } else {
      setVideos([]);
    }
  }, [selectedPlaylist]);

  useEffect(() => {
    fetchPlaylists();
  }, [fetchPlaylists]);

  useEffect(() => {
    fetchVideos();
  }, [fetchVideos]);

  const handleSelectPlaylist = (playlist: Playlist) => {
    setSelectedPlaylist(playlist);
    touchPlaylist(playlist.id)
      .then(() => fetchPlaylists()) // Refresh playlists after touching
      .catch(err => console.error("Failed to update access time:", err));
  };

  const handleSync = async () => {
    setIsSyncing(true);
    try {
        await syncData();
        await fetchPlaylists();
    } catch (error) {
        console.error("Sync failed:", error);
        alert("Sync failed. Check the console for details.");
    } finally {
        setIsSyncing(false);
    }
  };

  const handleAddPlaylist = async () => {
    if (newPlaylistTitle.trim() === '') return;
    try {
        await addPlaylist({ title: newPlaylistTitle, description: newPlaylistDescription });
        setNewPlaylistTitle('');
        setNewPlaylistDescription('');
        setShowAddPlaylistModal(false);
        await fetchPlaylists();
    } catch (error) {
        console.error("Failed to add playlist:", error);
        alert("Failed to add playlist. Check the console for details.");
    }
  };

  const handleAddVideo = async () => {
    if (!selectedPlaylist || newVideoUrl.trim() === '') return;
    try {
        await addVideo(selectedPlaylist.id, newVideoUrl);
        setNewVideoUrl('');
        setShowAddVideoModal(false);
        await fetchVideos();
        await fetchPlaylists(); // Refresh playlists to update last_accessed_at
    } catch (error) {
        console.error("Failed to add video:", error);
        alert("Failed to add video. Check the console for details.");
    }
  };

  const handleDeletePlaylist = async (playlistId: string) => {
    if (window.confirm('Are you sure you want to delete this playlist? This will delete it from YouTube and cannot be undone.')) {
        try {
            await deletePlaylist(playlistId);
            if (selectedPlaylist?.id === playlistId) {
                setSelectedPlaylist(null);
            }
            await fetchPlaylists();
        } catch (error) {
            console.error("Failed to delete playlist:", error);
            alert("Failed to delete playlist. Check the console for details.");
        }
    }
  };

  const handleDeleteVideo = async (videoId: string) => {
    if (window.confirm('Are you sure you want to remove this video from the playlist?')) {
        try {
            await deleteVideo(videoId);
            await fetchVideos();
        } catch (error) {
            console.error("Failed to delete video:", error);
            alert("Failed to delete video. Check the console for details.");
        }
    }
  };

  const playlistSortOptions = [
    { value: 'newest', label: 'Recently Modified' },
    { value: 'a-z', label: 'A-Z' },
    { value: 'z-a', label: 'Z-A' },
  ];

  const videoSortOptions = [
    { value: 'newest', label: 'Newest Added' },
    { value: 'oldest', label: 'Oldest Added' },
    { value: 'a-z', label: 'A-Z' },
    { value: 'z-a', label: 'Z-A' },
  ];

  const sortedPlaylists = useMemo(() => {
    console.log('useMemo: Sorting playlists. Current sort:', playlistSort);
    const filtered = playlists.filter(p => p.title.toLowerCase().includes(playlistSearch.toLowerCase()));
    const sorted = [...filtered];
    switch (playlistSort) {
      case 'newest':
        return sorted.sort((a, b) => {
            const dateA = a.last_accessed_at ? new Date(a.last_accessed_at).getTime() : 0;
            const dateB = b.last_accessed_at ? new Date(b.last_accessed_at).getTime() : 0;
            return dateB - dateA;
        });
      case 'a-z':
        return sorted.sort((a, b) => a.title.localeCompare(b.title));
      case 'z-a':
        return sorted.sort((a, b) => b.title.localeCompare(a.title));
      default:
        return sorted;
    }
  }, [playlists, playlistSearch, playlistSort]);

  const sortedVideos = useMemo(() => {
    console.log('useMemo: Sorting videos. Current sort:', videoSort);
    const filtered = videos.filter(v => v.title.toLowerCase().includes(videoSearch.toLowerCase()));
    const sorted = [...filtered];
    switch (videoSort) {
      case 'newest':
        return sorted.sort((a, b) => {
            const dateA = a.local_created_at ? new Date(a.local_created_at).getTime() : 0;
            const dateB = b.local_created_at ? new Date(b.local_created_at).getTime() : 0;
            return dateB - dateA;
        });
      case 'oldest':
        return sorted.sort((a, b) => {
            const dateA = a.local_created_at ? new Date(a.local_created_at).getTime() : 0;
            const dateB = b.local_created_at ? new Date(b.local_created_at).getTime() : 0;
            return dateA - dateB;
        });
      case 'a-z':
        return sorted.sort((a, b) => a.title.localeCompare(b.title));
      case 'z-a':
        return sorted.sort((a, b) => b.title.localeCompare(a.title));
      default:
        return sorted;
    }
  }, [videos, videoSearch, videoSort]);

  return (
    <div className="flex flex-col h-screen p-4 sm:p-6 lg:p-8 bg-gray-900 text-white">
      <header className="flex items-center justify-between mb-6 pb-4 border-b border-gray-700">
        <div className="flex items-center gap-4">
          <img src={user.avatar_url || ''} alt={user.displayName || 'User'} className="w-12 h-12 rounded-full" />
          <div>
            <h1 className="text-xl font-bold">Welcome, {user.displayName}</h1>
            <p className="text-sm text-gray-400">{user.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
            <button onClick={handleSync} disabled={isSyncing} className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg transition-colors disabled:bg-gray-500 disabled:cursor-not-allowed">
                {isSyncing ? <Spinner /> : 'Sync with YouTube'}
            </button>
            <button onClick={onLogout} className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg transition-colors">
                Sign Out
            </button>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6 flex-grow overflow-hidden">
        <aside className="md:col-span-1 lg:col-span-1 bg-gray-800 p-4 rounded-lg overflow-y-auto">
          <h2 className="text-xl font-bold mb-4">Your Playlists</h2>
          <div className="flex justify-between items-center mb-4 gap-2">
            <button onClick={() => setShowAddPlaylistModal(true)} className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-lg transition-colors flex-shrink-0">Add</button>
            <SortDropdown options={playlistSortOptions} onSelect={setPlaylistSort} currentSort={playlistSort} />
          </div>
          <div className="mb-4"><input type="text" placeholder="Search Playlists" value={playlistSearch} onChange={(e) => setPlaylistSearch(e.target.value)} className="w-full bg-gray-700 text-white p-3 rounded-md"/></div>
          {loadingPlaylists ? <Spinner/> : (
            <ul className="space-y-2">
              {sortedPlaylists.map(playlist => (
                <li key={playlist.id}>
                  <div onClick={() => handleSelectPlaylist(playlist)} className={`p-3 rounded-md cursor-pointer transition-colors flex justify-between items-center group ${selectedPlaylist?.id === playlist.id ? 'bg-red-600/80' : 'bg-gray-700 hover:bg-gray-600'}`}>
                    <span className="font-semibold truncate pr-2">{playlist.title}</span>
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleDeletePlaylist(playlist.id); }}
                      className="text-gray-400 hover:text-white opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-full hover:bg-gray-600"
                      aria-label="Delete playlist"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          { !loadingPlaylists && playlists.length === 0 && 
            <div className="text-center text-gray-400 p-4">
                <p>No playlists found.</p>
                <p className="text-sm mt-2">Click 'Sync with YouTube' to fetch your data.</p>
            </div>
          }
        </aside>

        <main className="md:col-span-2 lg:col-span-3 bg-gray-800 p-4 rounded-lg overflow-y-auto">
          {selectedPlaylist ? (
            <div>
              <div className="flex justify-between items-start mb-4">
                <div>
                    <h2 className="text-2xl font-bold">{selectedPlaylist.title}</h2>
                    <p className="text-gray-400 mt-1">{selectedPlaylist.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setShowAddVideoModal(true)} className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-lg transition-colors flex-shrink-0">Add</button>
                  <SortDropdown options={videoSortOptions} onSelect={setVideoSort} currentSort={videoSort} />
                </div>
              </div>
              <div className="mb-4">
                <input type="text" placeholder="Search Videos in this Playlist" value={videoSearch} onChange={(e) => setVideoSearch(e.target.value)} className="w-full bg-gray-700 text-white p-3 rounded-md"/>
              </div>
              {loadingVideos ? <Spinner /> : (
                <div className="space-y-4">
                  {sortedVideos.map(video => (
                    <div key={video.id} className="flex items-center gap-4 bg-gray-700 p-2 rounded-md group">
                      <img src={video.thumbnail_url} alt={video.title} className="w-32 h-18 object-cover rounded-md" />
                      <div className="flex-grow">
                        <a href={`https://www.youtube.com/watch?v=${video.video_id}`} target="_blank" rel="noopener noreferrer" className="hover:underline">
                          <h3 className="font-semibold">{video.title}</h3>
                        </a>
                        <p className="text-sm text-gray-400">{video.channel_title}</p>
                        <span className="text-sm text-gray-500">{formatDuration(video.duration)}</span>
                      </div>
                      <button 
                        onClick={() => handleDeleteVideo(video.id)}
                        className="text-gray-400 hover:text-white opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-full hover:bg-gray-600 mr-2"
                        aria-label="Delete video"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                      </button>
                    </div>
                  ))}
                  {sortedVideos.length === 0 && (
                    <p className="text-gray-400">
                      {videos.length > 0 ? 'No videos match your search.' : 'This playlist is empty.'}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (<div className="flex items-center justify-center h-full"><p className="text-gray-500">Select a playlist to view its videos.</p></div>)}
        </main>
      </div>

      {/* Add Playlist Modal */}
      {showAddPlaylistModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center">
          <div className="bg-gray-800 p-8 rounded-lg shadow-2xl w-full max-w-md">
            <h2 className="text-2xl font-bold mb-4">Add New Playlist</h2>
            <input type="text" placeholder="Playlist Title" value={newPlaylistTitle} onChange={(e) => setNewPlaylistTitle(e.target.value)} className="w-full bg-gray-700 text-white p-3 rounded-md mb-4"/>
            <textarea placeholder="Playlist Description" value={newPlaylistDescription} onChange={(e) => setNewPlaylistDescription(e.target.value)} className="w-full bg-gray-700 text-white p-3 rounded-md mb-4" rows={4}/>
            <div className="flex justify-end gap-4">
              <button onClick={() => setShowAddPlaylistModal(false)} className="bg-gray-600 hover:bg-gray-700 text-white font-bold py-2 px-4 rounded-lg transition-colors">Cancel</button>
              <button onClick={handleAddPlaylist} className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-lg transition-colors">Add Playlist</button>
            </div>
          </div>
        </div>
      )}

      {/* Add Video Modal */}
      {showAddVideoModal && selectedPlaylist && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center">
          <div className="bg-gray-800 p-8 rounded-lg shadow-2xl w-full max-w-md">
            <h2 className="text-2xl font-bold mb-4">Add Video to {selectedPlaylist.title}</h2>
            <input type="text" placeholder="YouTube Video URL" value={newVideoUrl} onChange={(e) => setNewVideoUrl(e.target.value)} className="w-full bg-gray-700 text-white p-3 rounded-md mb-4"/>
            <div className="flex justify-end gap-4">
              <button onClick={() => setShowAddVideoModal(false)} className="bg-gray-600 hover:bg-gray-700 text-white font-bold py-2 px-4 rounded-lg transition-colors">Cancel</button>
              <button onClick={handleAddVideo} className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-lg transition-colors">Add Video</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
