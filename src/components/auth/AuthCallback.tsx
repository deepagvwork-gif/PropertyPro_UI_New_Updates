import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { Loader2 } from 'lucide-react';

/**
 * AuthCallback component handles Supabase auth redirects for HashRouter
 * This is necessary because HashRouter and Supabase's automatic token detection
 * don't work well together. We manually extract and handle the tokens.
 */
export const AuthCallback: React.FC = () => {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleAuthCallback = async () => {
      try {
        // Get the full URL hash (everything after #)
        const hashParams = window.location.hash;
        
        console.log('Auth callback - full hash:', hashParams);

        // Extract parameters from hash
        // HashRouter creates URLs like: #/auth/callback#access_token=xxx
        // We need to handle the double hash situation
        
        let params: URLSearchParams;
        
        if (hashParams.includes('access_token')) {
          // Find where the actual auth parameters start (after the second #)
          let paramString = hashParams;
          
          // Check for double hash pattern: #/auth/callback#access_token=...
          const doubleHashIndex = hashParams.indexOf('#', 1); // Find second #
          if (doubleHashIndex > 0) {
            // Extract everything after the second #
            paramString = hashParams.substring(doubleHashIndex + 1);
          } else {
            // Single hash, just remove the leading #
            paramString = hashParams.substring(1);
            // Remove route path if present
            paramString = paramString.replace(/^auth\/callback[\?#]?/, '');
          }
          
          // Remove any leading ? or & characters
          paramString = paramString.replace(/^[?&]+/, '');
          
          console.log('Extracted param string:', paramString);
          
          params = new URLSearchParams(paramString);
          
          const accessToken = params.get('access_token');
          const refreshToken = params.get('refresh_token');
          const type = params.get('type');
          const error = params.get('error');
          const errorDescription = params.get('error_description');

          console.log('Parsed params:', { 
            accessToken: accessToken ? accessToken.substring(0, 20) + '...' : null, 
            refreshToken: !!refreshToken, 
            type, 
            error 
          });

          if (error) {
            throw new Error(errorDescription || error);
          }

          if (accessToken && refreshToken) {
            // Set the session with the tokens
            const { data, error: sessionError } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken
            });

            if (sessionError) {
              throw sessionError;
            }

            console.log('✅ Session set successfully!');

            // Route based on the type of auth event
            if (type === 'recovery') {
              // Password reset - go to new password page
              console.log('Routing to new password page...');
              navigate('/auth/new-password', { replace: true });
            } else if (type === 'signup' || type === 'invite') {
              // Email confirmation - go to success page
              console.log('Routing to confirmation success page...');
              navigate('/auth/confirmation-success', { replace: true });
            } else {
              // Default - go to dashboard
              console.log('Routing to dashboard...');
              navigate('/dashboard', { replace: true });
            }
          } else {
            console.error('Token extraction failed:', { 
              hasAccessToken: !!accessToken, 
              hasRefreshToken: !!refreshToken,
              paramString 
            });
            throw new Error('Missing authentication tokens');
          }
        } else {
          console.warn('No access_token found in hash, redirecting to login');
          // No auth tokens found, redirect to login
          navigate('/auth/login', { replace: true });
        }
      } catch (err) {
        console.error('Auth callback error:', err);
        const errorMessage = err instanceof Error ? err.message : 'Authentication failed';
        setError(errorMessage);
        
        // Redirect to login after showing error briefly
        setTimeout(() => {
          navigate('/auth/login', { replace: true });
        }, 3000);
      }
    };

    handleAuthCallback();
  }, [navigate]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F9F7E7]">
        <div className="glass rounded-lg p-8 max-w-md text-center">
          <div className="text-red-600 mb-4">
            <svg className="w-16 h-16 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-800 mb-2">Authentication Error</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <p className="text-sm text-gray-500">Redirecting to login...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F9F7E7]">
      <div className="glass rounded-lg p-8 max-w-md text-center">
        <Loader2 className="w-16 h-16 mx-auto mb-4 text-green-800 animate-spin" />
        <h2 className="text-xl font-bold text-gray-800 mb-2">Completing Authentication...</h2>
        <p className="text-gray-600">Please wait while we verify your session.</p>
      </div>
    </div>
  );
};

