import { useState, useEffect } from "react";
import { X, Play, SkipForward } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const WELCOME_VIDEO_URL = "https://www.skriptflo.com/assets/onboarding-video.mp4";

interface WelcomeVideoModalProps {
  onComplete?: () => void;
}

export default function WelcomeVideoModal({ onComplete }: WelcomeVideoModalProps) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const hasSeenVideo = localStorage.getItem('hasSeenWelcomeVideo');
    if (!hasSeenVideo) {
      setIsOpen(true);
    }
  }, []);

  const handleClose = () => {
    setIsOpen(false);
    localStorage.setItem('hasSeenWelcomeVideo', 'true');
    onComplete?.();
  };

  const handleSkip = () => {
    setIsOpen(false);
    localStorage.setItem('hasSeenWelcomeVideo', 'true');
    onComplete?.();
  };

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="sm:max-w-3xl bg-slate-950 border-slate-800 text-white">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
            Welcome to ScriptFlow
          </DialogTitle>
        </DialogHeader>
        
        <div className="relative aspect-video bg-slate-900 rounded-xl overflow-hidden">
          <video
            className="w-full h-full object-cover"
            autoPlay
            muted
            loop
            playsInline
          >
            <source src={WELCOME_VIDEO_URL} type="video/mp4" />
            Your browser does not support the video tag.
          </video>
          
          <div className="absolute inset-0 flex items-center justify-center bg-black/40">
            <div className="text-center space-y-4">
              <div className="w-20 h-20 mx-auto bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center animate-pulse">
                <Play className="w-10 h-10 text-white ml-1" />
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-bold">AI-Powered Screenwriting</h3>
                <p className="text-slate-300 max-w-md mx-auto">
                  Where your stories find their structure. AI-powered screenwriting for visionary filmmakers.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-between items-center pt-4">
          <p className="text-sm text-slate-400">
            Start your journey today
          </p>
          <div className="flex gap-3">
            <Button
              variant="ghost"
              onClick={handleSkip}
              className="text-slate-400 hover:text-white"
            >
              <SkipForward className="w-4 h-4 mr-2" />
              Skip Tour
            </Button>
            <Button
              onClick={handleClose}
              className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500"
            >
              Start Exploring
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}