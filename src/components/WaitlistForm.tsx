"use client";

import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Mail, CheckCircle2, Loader2 } from 'lucide-react';
import { showError, showSuccess } from '@/utils/toast';

interface WaitlistFormProps {
  variant?: 'inline' | 'card';
  onSuccess?: () => void;
}

const WaitlistForm: React.FC<WaitlistFormProps> = ({ variant = 'inline', onSuccess }) => {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setLoading(true);
    try {
      const res = await fetch('https://www.skriptflo.com/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name, source: 'landing_page' }),
      });

      const data = await res.json();
      
      if (res.ok) {
        setSuccess(true);
        showSuccess('Added to waitlist!');
        onSuccess?.();
      } else if (data.error === 'Already on waitlist') {
        showSuccess('You\'re already on the waitlist!');
        setSuccess(true);
      } else {
        showError(data.error || 'Failed to join waitlist');
      }
    } catch (err) {
      showError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="flex items-center gap-2 text-green-600 dark:text-green-400">
        <CheckCircle2 className="h-5 w-5" />
        <span className="font-medium">You're on the list!</span>
      </div>
    );
  }

  if (variant === 'card') {
    return (
      <Card className="border-2 border-primary/20 shadow-lg">
        <CardContent className="p-6">
          <h3 className="text-xl font-bold mb-2">Join the Waitlist</h3>
          <p className="text-muted-foreground text-sm mb-4">
            Be the first to know when new features launch.
          </p>
          <form onSubmit={handleSubmit} className="space-y-3">
            <Input
              type="text"
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              type="email"
              placeholder="your@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Join Waitlist'}
            </Button>
          </form>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 w-full max-w-md">
      <div className="relative flex-1">
        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          type="email"
          placeholder="Enter your email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="pl-10"
          required
        />
      </div>
      <Button type="submit" disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Join Waitlist'}
      </Button>
    </form>
  );
};

export default WaitlistForm;