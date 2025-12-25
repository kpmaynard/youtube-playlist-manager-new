import React from 'react';
import { YouTubeIcon } from './icons/YouTubeIcon';

const Login: React.FC = () => {
  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-900">
      <div className="text-center p-8 bg-gray-800 rounded-2xl shadow-2xl max-w-md w-full">
        <div className="flex justify-center mb-6">
            <YouTubeIcon className="w-24 h-24" />
        </div>
        <h1 className="text-4xl font-bold text-white mb-2">YouTube Playlist Manager</h1>
        <p className="text-gray-400 mb-8">Your personal space to organize and enjoy your favorite content.</p>
        
        {/* This is now a simple link to the backend auth route */}
        <a 
          href="http://localhost:3001/auth/google"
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