const functions = require("firebase-functions");
const admin = require("firebase-admin");
const { google } = require("googleapis");
const cors = require("cors")({ origin: true });

admin.initializeApp();

const db = admin.firestore();

exports.syncYouTubeData = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError(
      "unauthenticated",
      "The function must be called while authenticated."
    );
  }

  const accessToken = data.data.accessToken;
  if (!accessToken) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "The function must be called with an access token."
    );
  }

  const oauth2Client = new google.auth.OAuth2();
  oauth2Client.setCredentials({ access_token: accessToken });

  const youtube = google.youtube({
    version: "v3",
    auth: oauth2Client,
  });

  try {
    const response = await youtube.playlists.list({
      mine: true,
      part: "snippet,contentDetails",
      maxResults: 50,
    });

    const playlists = response.data.items;
    if (!playlists || playlists.length === 0) {
      return { success: true, message: "No playlists found." };
    }

    for (const playlist of playlists) {
      const playlistRef = db
        .collection("users")
        .doc(context.auth.uid)
        .collection("playlists")
        .doc(playlist.id);

      await playlistRef.set({
        title: playlist.snippet.title,
        description: playlist.snippet.description,
        thumbnailUrl: playlist.snippet.thumbnails.default.url,
      });

      let nextPageToken = null;
      do {
        const playlistItemsResponse = await youtube.playlistItems.list({
          playlistId: playlist.id,
          part: "snippet,contentDetails",
          maxResults: 50,
          pageToken: nextPageToken,
        });

        const videoIds = playlistItemsResponse.data.items
          .map((item) => item.contentDetails.videoId)
          .join(",");

        if (videoIds) {
            const videosResponse = await youtube.videos.list({
              id: videoIds,
              part: "contentDetails",
            });

            for (let i = 0; i < playlistItemsResponse.data.items.length; i++) {
              const item = playlistItemsResponse.data.items[i];
              const video = videosResponse.data.items[i];
              const videoRef = playlistRef
                .collection("videos")
                .doc(item.contentDetails.videoId);

              await videoRef.set({
                title: item.snippet.title,
                description: item.snippet.description,
                thumbnailUrl: item.snippet.thumbnails.default.url,
                position: item.snippet.position,
                duration: video ? video.contentDetails.duration : null,
              });
            }
        }

        nextPageToken = playlistItemsResponse.data.nextPageToken;
      } while (nextPageToken);
    }
    return { success: true, message: "Sync completed successfully." };

  } catch (error) {
    console.error("Error syncing YouTube data:", error.response ? error.response.data : error.message);
    throw new functions.https.HttpsError(
      "internal",
      "Unable to sync YouTube data.",
      error.response ? error.response.data : error.message
    );
  }
});

exports.testAuth = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError(
      "unauthenticated",
      "The function must be called while authenticated."
    );
  }
  return { success: true, message: "User is authenticated." };
});

exports.addVideoUrl = functions.https.onCall(async (data, context) => {
  // ... (rest of the function is the same)
});

function extractVideoId(url) {
  const regex = /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:[^\/\n\s]+\/\S+\/|(?:v|e(?:mbed)?)\/|\S*?[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/; 
  const match = url.match(regex);
  return match ? match[1] : null;
}

async function getNextVideoPosition(userId, playlistId) {
  const videosRef = db
    .collection("users")
    .doc(userId)
    .collection("playlists")
    .doc(playlistId)
    .collection("videos");

  const snapshot = await videosRef.orderBy("position", "desc").limit(1).get();
  if (snapshot.empty) {
    return 0;
  }

  return snapshot.docs[0].data().position + 1;
}