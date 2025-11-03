import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Mail, CheckCircle, Clock } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { Button } from '../webapp-ui/Button';
import { maskEmail } from '../../utils/validation';
import { supabase } from '../../lib/supabase';

export const VerificationPage: React.FC = () => {
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [verified, setVerified] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);
  
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email || '';

  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  const handleResend = async () => {
    if (!email) {
      setResendError('Email address not found. Please try signing up again.');
      return;
    }

    setResending(true);
    setResendError(null);
    setResendSuccess(false);
    
    try {
      // ✅ ACTUALLY RESEND VERIFICATION EMAIL VIA SUPABASE
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email,
        options: {
          emailRedirectTo: `${window.location.origin}/#/auth/callback`
        }
      });

      if (error) {
        throw error;
      }

      setResendSuccess(true);
      setResendCooldown(60); // 60 second cooldown
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to resend email';
      setResendError(errorMessage);
    } finally {
      setResending(false);
    }
  };

  const handleVerifyDemo = () => {
    setVerified(true);
    setTimeout(() => {
      navigate('/auth/login');
    }, 2000);
  };

  if (verified) {
    return (
      <AuthLayout
        title="Email Verified!"
        subtitle="Your account has been successfully verified"
      >
        <div className="text-center space-y-6">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
          
          <p className="text-gray-600">
            Redirecting you to login page...
          </p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Verify Your Email"
      subtitle="We've sent a verification link to your email"
    >
      <div className="text-center space-y-6">
        <div className="w-16 h-16 glass rounded-full flex items-center justify-center mx-auto glow">
          <Mail className="w-8 h-8 text-green-800" />
        </div>

        <div className="space-y-2">
          <p className="text-glass-muted">
            We've sent a verification email to:
          </p>
          <p className="font-medium text-glass">
            {maskEmail(email)}
          </p>
        </div>

        <div className="space-y-3">
          <p className="text-sm text-glass-muted">
            Click the link in the email to verify your account. 
            If you don't see the email, check your spam folder.
          </p>
          
          {/* Success/Error Messages */}
          {resendSuccess && (
            <div className="p-3 rounded-lg bg-green-50 border border-green-200">
              <p className="text-sm text-green-800">
                ✅ Verification email sent successfully! Check your inbox.
              </p>
            </div>
          )}
          
          {resendError && (
            <div className="p-3 rounded-lg glass-error">
              <p className="text-sm text-red-600">
                {resendError}
              </p>
            </div>
          )}
          
          <div className="space-y-3">
            <Button
              onClick={handleResend}
              variant="outline"
              className="w-full"
              loading={resending}
              disabled={resendCooldown > 0 || !email}
            >
              {resendCooldown > 0 ? (
                <div className="flex items-center gap-2">
                  <Clock size={16} />
                  Resend in {resendCooldown}s
                </div>
              ) : (
                'Resend Verification Email'
              )}
            </Button>
          </div>
        </div>

        <div className="border-t pt-4 space-y-2">
          <p className="text-sm text-glass-muted">
            Need to use a different email address?
          </p>
          <Link
            to="/auth/signup"
            className="text-sm text-green-800 hover:text-green-900 font-medium"
          >
            Change Email Address
          </Link>
        </div>

        <div className="text-center">
          <Link
            to="/auth/login"
            className="text-sm text-glass-muted hover:text-glass"
          >
            ← Back to Login
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
};