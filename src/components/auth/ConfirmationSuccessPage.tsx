import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, ArrowRight, Sparkles } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { Button } from '../webapp-ui/Button';
import { useAuth } from '../../hooks/useAuth';

export const ConfirmationSuccessPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [countdown, setCountdown] = useState(5);

  useEffect(() => {
    // Start countdown
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    } else {
      // Redirect to login when countdown reaches 0
      navigate('/auth/login');
    }
  }, [countdown, navigate]);

  return (
    <AuthLayout
      title="Email Verified!"
      subtitle="Your account has been successfully verified"
    >
      <div className="text-center space-y-6">
        {/* Success Icon with Glass Effect */}
        <div className="relative">
          <div className="w-20 h-20 glass rounded-full flex items-center justify-center mx-auto glow animate-scale-in">
            <div className="w-16 h-16 bg-gradient-to-br from-green-400 to-green-600 rounded-full flex items-center justify-center">
              <CheckCircle className="w-10 h-10 text-white" strokeWidth={3} />
            </div>
          </div>
          {/* Sparkle decorations */}
          <Sparkles className="absolute top-0 right-1/4 w-5 h-5 text-green-600 animate-pulse" />
          <Sparkles className="absolute bottom-0 left-1/4 w-4 h-4 text-green-500 animate-pulse" style={{ animationDelay: '0.3s' }} />
        </div>
        
        {/* Success Message */}
        <div className="space-y-3">
          <h3 className="text-2xl font-bold text-green-800">
            Welcome to PropertyPro! 🎉
          </h3>
          <p className="text-glass-muted text-base">
            Your email has been verified successfully.
          </p>
          <p className="text-glass text-sm">
            You can now login and start managing your properties.
          </p>
        </div>

        {/* Countdown with Glass Effect */}
        <div className="py-4">
          <div className="inline-flex items-center gap-2 px-6 py-3 glass rounded-lg glow">
            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-green-800/10">
              <span className="font-bold text-green-800 text-lg">{countdown}</span>
            </div>
            <p className="text-sm text-glass-muted">
              Redirecting to login...
            </p>
          </div>
        </div>

        {/* Action Button */}
        <Button
          onClick={() => navigate('/auth/login')}
          className="w-full group"
        >
          <span>Login Now</span>
          <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </Button>

        {/* Additional Info with Glass Border */}
        <div className="pt-4 border-t border-white/20">
          <p className="text-xs text-glass-muted">
            Use the email and password you registered with to login.
          </p>
        </div>

        {/* Feature Highlights */}
        <div className="grid grid-cols-3 gap-3 pt-2">
          <div className="glass rounded-lg p-3 hover:glow transition-all">
            <p className="text-xs font-medium text-green-800">📊</p>
            <p className="text-xs text-glass-muted mt-1">Track Rent</p>
          </div>
          <div className="glass rounded-lg p-3 hover:glow transition-all">
            <p className="text-xs font-medium text-green-800">🏠</p>
            <p className="text-xs text-glass-muted mt-1">Manage Properties</p>
          </div>
          <div className="glass rounded-lg p-3 hover:glow transition-all">
            <p className="text-xs font-medium text-green-800">📁</p>
            <p className="text-xs text-glass-muted mt-1">Store Documents</p>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes scale-in {
          0% {
            transform: scale(0.5);
            opacity: 0;
          }
          50% {
            transform: scale(1.1);
          }
          100% {
            transform: scale(1);
            opacity: 1;
          }
        }
        .animate-scale-in {
          animation: scale-in 0.5s ease-out;
        }
      `}</style>
    </AuthLayout>
  );
};

