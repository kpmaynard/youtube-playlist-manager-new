import React, { useState, useEffect } from 'react';
import type { User } from './types'; // Assuming you have a User type defined
import { getMe, logout } from './src/services/apiService';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import Spinner from './components/Spinner';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check if the user has an active session on the backend
    const checkUserSession = async () => {
      try {
        const currentUser = await getMe();
        setUser(currentUser);
      } catch {
        // If getMe fails (e.g., 401 Unauthorized), user is not logged in
        setUser(null);
      }
      setLoading(false);
    };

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
        <Login />
      )}
    </div>
  );
};

export default App;
