import React, { useEffect, useState } from 'react';
import { YouTubeIcon } from './icons/YouTubeIcon';
import { getLocalUser, loginAsLocalUser } from '../src/services/apiService';

interface LoginProps {
  onLoginSuccess?: () => void;
}

const Login: React.FC<LoginProps> = ({ onLoginSuccess }) => {
  const [localUser, setLocalUser] = useState<{ id: string; displayName: string; email: string } | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getLocalUser()
      .then((data) => {
        if (data?.available && data?.user) {
          setLocalUser(data.user);
        }
      })
      .catch(() => {
        // Silently continue if local user is not reachable
      });
  }, []);

  const handleLocalLogin = async () => {
    if (!localUser) return;
    setIsLoggingIn(true);
    setError(null);
    try {
      await loginAsLocalUser(localUser.id);
      if (onLoginSuccess) {
        onLoginSuccess();
      } else {
        window.location.reload();
      }
    } catch (err: any) {
      setError(err.message || 'Failed to sign in');
      setIsLoggingIn(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-900">
      <div className="text-center p-8 bg-gray-800 rounded-2xl shadow-2xl max-w-md w-full">
        <div className="flex justify-center mb-6">
            <YouTubeIcon className="w-24 h-24" />
        </div>
        <h1 className="text-4xl font-bold text-white mb-2">YouTube Playlist Manager</h1>
        <p className="text-gray-400 mb-8">Your personal space to organize and enjoy your favorite content.</p>

        {error && (
          <div className="mb-4 p-3 bg-red-900/50 border border-red-500 rounded-lg text-red-200 text-sm">
            {error}
          </div>
        )}

        {localUser && (
          <div className="mb-6">
            <button
              onClick={handleLocalLogin}
              disabled={isLoggingIn}
              className="inline-flex items-center justify-center w-full px-6 py-3 text-lg font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors duration-300 shadow-lg mb-3 cursor-pointer disabled:opacity-50"
            >
              {isLoggingIn ? 'Signing In...' : `Continue as ${localUser.displayName || 'Keith'}`}
            </button>
            <p className="text-xs text-gray-400">
              Access database from this network device ({localUser.email})
            </p>
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-700"></div>
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-gray-800 px-2 text-gray-500">Or sign in with Google</span>
              </div>
            </div>
          </div>
        )}
        
        {/* Link to the backend auth route proxied by Vite */}
        <a 
          href="/auth/google"
          className="inline-flex items-center justify-center w-full px-6 py-3 text-lg font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors duration-300 shadow-lg"
        >
          Sign In with Google
        </a>

        <p className="text-xs text-gray-500 mt-8">By signing in, you agree to absolutely nothing. This is a demo app.</p>
      </div>
    </div>
  );
};

export default Login;