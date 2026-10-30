import React, { useState, useEffect } from 'react';
import type { User } from './types'; // Assuming you have a User type defined
import { getMe, logout, AuthError } from './src/services/apiService';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import Spinner from './components/Spinner';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Check if the user has an active session on the backend.
  // Retries on network errors (e.g. backend briefly restarting) so a
  // 1-second server restart doesn't permanently log the user out.
  const checkUserSession = async () => {
    const MAX_RETRIES = 5;
    const RETRY_DELAY_MS = 2000; // 2 seconds between retries

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const currentUser = await getMe();
        setUser(currentUser);
        setLoading(false);
        return;
      } catch (err) {
        if (err instanceof AuthError) {
          // Genuine 401: user is not logged in. Stop immediately.
          setUser(null);
          setLoading(false);
          return;
        }
        // Network error or other transient failure.
        if (attempt < MAX_RETRIES) {
          console.warn(`Session check failed (attempt ${attempt + 1}/${MAX_RETRIES + 1}), retrying in ${RETRY_DELAY_MS}ms…`, err);
          await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS));
        } else {
          // Exhausted all retries — backend is genuinely down.
          console.error('Session check failed after all retries. Showing login screen.', err);
          setUser(null);
          setLoading(false);
        }
      }
    }
  };

  useEffect(() => {
    checkUserSession();
  }, []);


  const handleLogout = async () => {
    try {
        await logout();
        setUser(null);
    } catch (error) {
        console.error("Failed to log out:", error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-900">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900">
      {user ? (
        // We will need to update Dashboard to work with the new services
        // For now, we pass the user and a logout handler
        <Dashboard user={user} onLogout={handleLogout} />
      ) : (
        <Login onLoginSuccess={checkUserSession} />
      )}
    </div>
  );
};

export default App;
