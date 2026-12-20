"use client";

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/use-auth';
import { api } from '@/lib/api';
import { showError, showSuccess } from '@/utils/toast';
import { Loader2 } from 'lucide-react';

const countries = [
  'Malawi',
  'Nigeria',
  'South Africa',
  'Ghana',
  'Kenya',
  'Egypt',
  'Ethiopia',
  'Tanzania',
  'Uganda',
  'Zambia',
  'Zimbabwe',
  'Botswana',
  'Rwanda',
  'Other',
];

const professions = [
  'Screenwriter',
  'Director',
  'Producer',
  'Actor/Actress',
  'Cinematographer',
  'Editor',
  'Film Student',
  'Film Enthusiast',
  'Other',
];

function ProfileCompletion() {
  const [fullName, setFullName] = useState('');
  const [country, setCountry] = useState('');
  const [profession, setProfession] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      showError('Full name is required');
      return;
    }
    setLoading(true);
    try {
      const res = await api.fetch('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ full_name: fullName, country, profession }),
      });
      if (!res.ok) throw new Error('Failed to update profile');
      showSuccess('Profile completed!');
      navigate('/dashboard');
    } catch (err: any) {
      showError(err.message || 'Failed to complete profile');
    } finally {
      setLoading(false);
    }
  };

  const handleSkip = async () => {
    setLoading(true);
    try {
      const res = await api.fetch('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ full_name: fullName || user?.email?.split('@')[0] || 'User' }),
      });
      if (!res.ok) throw new Error('Failed to update profile');
      navigate('/dashboard');
    } catch (err: any) {
      showError(err.message || 'Failed to skip');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-background p-4">
      <div className="w-full max-w-md p-8 space-y-6 bg-card rounded-xl shadow-lg border">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold">Complete Your Profile</h1>
          <p className="text-muted-foreground">
            Help us personalize your ScriptFlow experience
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="full_name">Full Name *</Label>
            <Input
              id="full_name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              required
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="country">Country</Label>
            <select
              id="country"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="">Select your country</option>
              {countries.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="profession">Profession / Role</Label>
            <select
              id="profession"
              value={profession}
              onChange={(e) => setProfession(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="">Select your role</option>
              {professions.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? <Loader2 className="animate-spin mr-2" size={16} /> : 'Complete Profile'}
          </Button>

          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={handleSkip}
            disabled={loading}
          >
            Skip for now
          </Button>
        </form>

        <p className="text-center text-xs text-muted-foreground">
          You can update this later in Settings
        </p>
      </div>
    </div>
  );
}

export default ProfileCompletion;