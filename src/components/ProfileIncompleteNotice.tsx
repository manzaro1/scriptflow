import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { UserCircle2, X } from 'lucide-react';

const ProfileIncompleteNotice = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState(false);

  const incomplete = !!user && !user.profile_complete;

  if (!incomplete || dismissed) return null;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-amber-500/30 bg-amber-500/[0.06] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2.5 sm:items-center">
        <UserCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 sm:mt-0" />
        <p className="text-sm text-foreground">
          <span className="font-medium">Finish your writer profile</span>
          <span className="text-muted-foreground"> — add your name, country, and role so your scripts carry proper credits. When you&apos;re ready for unlimited AI, more scripts, and production tools, see <button type="button" onClick={() => navigate('/pricing')} className="underline underline-offset-2 hover:text-foreground">Pricing</button>.</span>
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <Button
          size="sm"
          variant="outline"
          className="h-8 border-amber-500/40 bg-background text-xs font-medium hover:bg-amber-500/10"
          onClick={() => navigate('/profile-setup?redirect=/dashboard')}
        >
          Complete profile
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss profile reminder"
        >
          <X size={14} />
        </Button>
      </div>
    </div>
  );
};

export default ProfileIncompleteNotice;
