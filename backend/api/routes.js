
// backend/api/routes.js
import express from 'express';
import { google } from 'googleapis';
import db from '../db/index.js';

const router = express.Router();

// Middleware to check if user is authenticated
const ensureAuth = (req, res, next) => {
    if (req.isAuthenticated()) {
      return next();
    }
    res.status(401).json({ error: 'User not authenticated' });
};

// Creates a Google OAuth2 client that can automatically refresh expired access tokens.
// Google access tokens expire after 1 hour. By providing the client ID, secret, and
// refresh token, the googleapis library will fetch a new access token transparently.
// The 'tokens' event saves the new access token back to the DB and req.user.
const createYouTubeClient = (req) => {
    const auth = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        'http://localhost:3001/auth/google/callback'
    );
    auth.setCredentials({
        access_token: req.user.accessToken,
        refresh_token: req.user.refreshToken,
    });
    // Fired whenever the googleapis library automatically refreshes the token.
    auth.on('tokens', (tokens) => {
        if (tokens.access_token) {
            console.log(`[Auth] Access token refreshed for user ${req.user.id}`);
            db.run('UPDATE users SET accessToken = ? WHERE id = ?', [tokens.access_token, req.user.id]);
            req.user.accessToken = tokens.access_token;
        }
    });
    return google.youtube({ version: 'v3', auth });
};

// --- Read Operations ---
router.get('/playlists', ensureAuth, (req, res) => {
    db.all("SELECT * FROM playlists WHERE user_id = ?", [req.user.id], (err, rows) => {
        if (err) {
            console.error("Error fetching playlists:", err);
            return res.status(500).json({ error: err.message });
        }
        res.json(rows);
    });
});

router.get('/playlists/:playlistId/videos', ensureAuth, (req, res) => {
    const { playlistId } = req.params;
    db.get("SELECT user_id FROM playlists WHERE id = ?", [playlistId], (err, playlist) => {
        if (err || !playlist || playlist.user_id !== req.user.id) {
            return res.status(403).json({ error: "Forbidden" });
        }
        db.all("SELECT * FROM videos WHERE playlist_id = ? ORDER BY position", [playlistId], (err, videos) => {
            if (err) {
                console.error("Error fetching videos:", err);
                return res.status(500).json({ error: err.message });
            }
            res.json(videos);
        });
    });
});

// --- Update Operation ---
router.post('/playlists/:playlistId/touch', ensureAuth, (req, res) => {
    const { playlistId } = req.params;
    const sql = "UPDATE playlists SET last_accessed_at = datetime('now') WHERE id = ? AND user_id = ?";
    db.run(sql, [playlistId, req.user.id], function(err) {
        if (err) {
            return res.status(500).json({ error: "Failed to update playlist access time." });
        }
        if (this.changes === 0) {
            return res.status(404).json({ error: "Playlist not found or user not authorized." });
        }
        res.status(200).json({ message: "Access time updated." });
    });
});

// --- Write Operations ---
router.post('/playlists', ensureAuth, async (req, res) => {
    if (!req.user || !req.user.accessToken) {
        return res.status(401).json({ error: 'Authentication token is missing.' });
    }
    const { title, description } = req.body;
    if (!title) {
        return res.status(400).json({ error: 'Title is required.' });
    }

    try {
        const youtube = createYouTubeClient(req);

        const playlistResponse = await youtube.playlists.insert({
            part: ['snippet', 'status'],
            requestBody: {
                snippet: { title, description },
                status: { privacyStatus: 'private' },
            },
        });

        const newPlaylist = playlistResponse.data;
        const sql = `INSERT INTO playlists (id, user_id, title, description, thumbnail_url, published_at) VALUES (?, ?, ?, ?, ?, ?)`;
        db.run(sql, [newPlaylist.id, req.user.id, newPlaylist.snippet.title, newPlaylist.snippet.description, newPlaylist.snippet.thumbnails.default?.url, newPlaylist.snippet.publishedAt], function(err) {
            if (err) {
                console.error("Error saving new playlist to DB:", err);
                youtube.playlists.delete({ id: newPlaylist.id });
                return res.status(500).json({ error: 'Failed to save playlist to local database.' });
            }
            res.status(201).json({ id: newPlaylist.id, ...newPlaylist.snippet });
        });

    } catch (error) {
        console.error('Error creating playlist:', error);
        res.status(500).json({ error: 'Failed to create playlist on YouTube.', details: error.message });
    }
});

router.post('/videos', ensureAuth, async (req, res) => {
    if (!req.user || !req.user.accessToken) {
        return res.status(401).json({ error: 'Authentication token is missing.' });
    }
    const { playlistId, videoUrl } = req.body;
    if (!playlistId || !videoUrl) {
        return res.status(400).json({ error: 'playlistId and videoUrl are required.' });
    }

    const videoIdMatch = videoUrl.match(/(?:v=|\/|embed\/|youtu.be\/)([a-zA-Z0-9_-]{11})/);
    if (!videoIdMatch) {
        return res.status(400).json({ error: 'Invalid YouTube URL format.' });
    }
    const videoId = videoIdMatch[1];

    try {
        const youtube = createYouTubeClient(req);

        const response = await youtube.playlistItems.insert({
            part: ['snippet'],
            requestBody: {
                snippet: {
                    playlistId: playlistId,
                    resourceId: { kind: 'youtube#video', videoId: videoId },
                },
            },
        });
        
        const newPlaylistItem = response.data;
        const videoDetailsResponse = await youtube.videos.list({ part: ['snippet', 'contentDetails'], id: [videoId] });
        const videoDetails = videoDetailsResponse.data.items[0];

        if (!videoDetails) {
            await youtube.playlistItems.delete({ id: newPlaylistItem.id });
            return res.status(404).json({ error: 'Could not fetch details for the provided video ID.' });
        }

        const videoSql = `INSERT INTO videos (id, playlist_id, title, thumbnail_url, position, duration, video_id, channel_title) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
        db.run(videoSql, [
            newPlaylistItem.id, playlistId, videoDetails.snippet.title, videoDetails.snippet.thumbnails.default?.url,
            newPlaylistItem.snippet.position, videoDetails.contentDetails.duration || 'P0D', videoId, videoDetails.snippet.channelTitle
        ], function(err) {
            if (err) {
                console.error("Error saving new video to DB:", err);
                youtube.playlistItems.delete({ id: newPlaylistItem.id });
                return res.status(500).json({ error: 'Failed to save video to local database.' });
            }
            
            const touchSql = "UPDATE playlists SET last_accessed_at = datetime('now') WHERE id = ? AND user_id = ?";
            db.run(touchSql, [playlistId, req.user.id]);

            res.status(201).json({ message: 'Video added successfully' });
        });

    } catch (error) {
        console.error('Error adding video:', error);
        res.status(500).json({ error: 'Failed to add video to YouTube playlist.', details: error.message });
    }
});

// --- Delete Operations ---

router.delete('/playlists/:playlistId', ensureAuth, async (req, res) => {
    if (!req.user || !req.user.accessToken) {
        return res.status(401).json({ error: 'Authentication token is missing.' });
    }
    const { playlistId } = req.params;

    try {
        const youtube = createYouTubeClient(req);

        await youtube.playlists.delete({ id: playlistId });

        db.run("DELETE FROM playlists WHERE id = ? AND user_id = ?", [playlistId, req.user.id], function(err) {
            if (err) {
                return res.status(500).json({ error: "Failed to delete playlist from local database." });
            }
            if (this.changes === 0) {
                return res.status(404).json({ error: "Playlist not found or user not authorized." });
            }
            res.status(204).send();
        });

    } catch (error) {
        console.error('Error deleting playlist:', error);
        if (error.code === 404) {
            db.run("DELETE FROM playlists WHERE id = ? AND user_id = ?", [playlistId, req.user.id]);
            return res.status(204).send();
        }
        res.status(500).json({ error: 'Failed to delete playlist.', details: error.message });
    }
});

router.delete('/videos/:videoId', ensureAuth, async (req, res) => {
    if (!req.user || !req.user.accessToken) {
        return res.status(401).json({ error: 'Authentication token is missing.' });
    }
    const { videoId } = req.params;

    try {
        const youtube = createYouTubeClient(req);

        await youtube.playlistItems.delete({ id: videoId });

        db.get("SELECT p.user_id FROM playlists p JOIN videos v ON v.playlist_id = p.id WHERE v.id = ?", [videoId], (err, row) => {
            if (err || !row || row.user_id !== req.user.id) {
                return res.status(403).json({ error: "Forbidden: You do not own the playlist this video belongs to." });
            }

            db.run("DELETE FROM videos WHERE id = ?", [videoId], function(err) {
                if (err) {
                    return res.status(500).json({ error: "Failed to delete video from local database." });
                }
                res.status(204).send();
            });
        });

    } catch (error) {
        console.error('Error deleting video:', error);
        if (error.code === 404) {
            db.run("DELETE FROM videos WHERE id = ? AND user_id = ?", [videoId, req.user.id]);
            return res.status(204).send();
        }
        res.status(500).json({ error: 'Failed to delete video.', details: error.message });
    }
});


// --- Sync Operation ---

router.get('/sync', ensureAuth, async (req, res) => {
    if (!req.user || !req.user.accessToken) {
        return res.status(401).json({ error: 'Authentication token is missing.' });
    }

    try {
        const youtube = createYouTubeClient(req);

        console.log("Starting YouTube data sync for user:", req.user.id);

        const channelsResponse = await youtube.channels.list({ part: ['id'], mine: true });
        const channels = channelsResponse.data.items;
        if (!channels || channels.length === 0) {
            return res.status(404).json({ error: "No YouTube channel found for this Google account." });
        }

        let allPlaylists = [];
        for (const channel of channels) {
            let nextPageToken = null;
            do {
                const playlistResponse = await youtube.playlists.list({
                    part: ['snippet', 'contentDetails'],
                    channelId: channel.id,
                    maxResults: 50,
                    pageToken: nextPageToken,
                });
                if (playlistResponse.data.items) {
                    allPlaylists.push(...playlistResponse.data.items);
                }
                nextPageToken = playlistResponse.data.nextPageToken;
            } while (nextPageToken);
        }

        console.log(`Found a total of ${allPlaylists.length} playlists across all channels.`);

        if (allPlaylists.length === 0) {
            return res.status(200).json({ message: 'No playlists found on YouTube to sync.' });
        }

        const playlistUpsertSql = `INSERT INTO playlists (id, user_id, title, description, thumbnail_url, published_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET title=excluded.title, description=excluded.description, thumbnail_url=excluded.thumbnail_url, published_at=excluded.published_at`;
        const videoUpsertSql = `INSERT INTO videos (id, playlist_id, title, thumbnail_url, position, duration, video_id, published_at, local_created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now')) ON CONFLICT(id) DO UPDATE SET title=excluded.title, thumbnail_url=excluded.thumbnail_url, position=excluded.position, duration=excluded.duration, published_at=excluded.published_at`;

        for (const p of allPlaylists) {
            db.run(playlistUpsertSql, [p.id, req.user.id, p.snippet.title, p.snippet.description, p.snippet.thumbnails.default?.url, p.snippet.publishedAt]);

            let allVideos = [];
            let nextPageToken = null;
            do {
                const videoResponse = await youtube.playlistItems.list({
                    part: ['snippet', 'contentDetails'],
                    playlistId: p.id,
                    maxResults: 50,
                    pageToken: nextPageToken,
                });
                if (videoResponse.data.items) {
                    allVideos.push(...videoResponse.data.items);
                }
                nextPageToken = videoResponse.data.nextPageToken;
            } while (nextPageToken);
            
            console.log(`  > Found ${allVideos.length} videos for playlist '${p.snippet.title}'`);
            if (allVideos.length === 0) continue;

            const videoIds = allVideos.map(v => v.contentDetails.videoId).filter(id => id);
            if (videoIds.length === 0) continue;

            const durationMap = new Map();
            const chunkSize = 50;
            for (let i = 0; i < videoIds.length; i += chunkSize) {
                const chunk = videoIds.slice(i, i + chunkSize);
                const durationResponse = await youtube.videos.list({ part: ['contentDetails'], id: chunk });
                durationResponse.data.items.forEach(item => { durationMap.set(item.id, item.contentDetails.duration); });
            }

            allVideos.forEach(v => {
                if (!v.contentDetails.videoId) return;
                db.run(videoUpsertSql, [
                    v.id, p.id, v.snippet.title, v.snippet.thumbnails.default?.url,
                    v.snippet.position, durationMap.get(v.contentDetails.videoId) || 'P0D',
                    v.contentDetails.videoId, v.snippet.publishedAt
                ], (err) => {
                    if (err) console.error(`Error inserting video ${v.snippet.title}:`, err.message);
                });
            });
        }

        console.log("Sync completed successfully for user:", req.user.id);
        res.status(200).json({ message: 'Sync completed successfully!' });

    } catch (error) {
        console.error('Error during YouTube data sync:', error);
        res.status(500).json({ error: 'Failed to sync YouTube data.', details: error.message });
    }
});

 

// 2. Add the Save Research route
router.post('/bridge/save', (req, res) => {
  // Security Check: Is the user logged in via Google?
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: "Auth expired. Please log in again." });
  }

  const { id, title, summary, script, lab } = req.body;
  const userId = req.user.id; // Pulling the ID from your Passport session

  const sql = `INSERT OR REPLACE INTO bridge_research 
               (id, user_id, title, summary_text, podcast_script, lab_json) 
               VALUES (?, ?, ?, ?, ?, ?)`;

  db.run(sql, [id, userId, title, summary, script, JSON.stringify(lab)], function(err) {
    if (err) {
      console.error("❌ Save Error:", err.message);
      return res.status(500).json({ error: "Database error" });
    }
    res.json({ status: "Success", message: "Research Vaulted!" });
  });
});

// This route grabs everything you've saved from SQLite
router.get('/bridge/library', (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: "Please log in to see your library." });
  }

  const sql = `SELECT * FROM bridge_research WHERE user_id = ? ORDER BY local_created_at DESC`;
  
  db.all(sql, [req.user.id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows); // These rows will populate your "Ready Modules" cards
  });
});

export default router;
