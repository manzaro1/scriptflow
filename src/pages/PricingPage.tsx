import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { api, Plan, Subscription } from '../lib/api';
import { Check, X, Crown, Sparkles, Zap, Loader2, Film, ArrowLeft, ShieldCheck, Clock, Users, MessageSquare, FileText, Bot, Star, Award, Gem } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/hooks/use-auth';

export default function PricingPage() {
  const [plans, setPlans] = useState<any[]>([]);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [usage, setUsage] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [currency, setCurrency] = useState<'MWK' | 'USD'>('MWK');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const resumedCheckout = useRef(false);
  const { isAuthenticated, loading: authLoading } = useAuth();

  useEffect(() => {
    loadData();
    
    // Check for payment callback
    const ref = searchParams.get('ref');
    const success = searchParams.get('success');
    if (ref && success) {
      verifyPayment(ref);
    }
  }, [searchParams]);

  async function loadData() {
    try {
      const plansRes = await fetch('https://www.skriptflo.com/api/payments/plans');
      const plansData = await plansRes.json();
      setPlans(plansData);

      if (isAuthenticated) {
        const subRes = await fetch('https://www.skriptflo.com/api/payments/subscription', {
          headers: { 'Authorization': `Bearer ${api.getToken()}` }
        });
        if (subRes.ok) {
          setSubscription(await subRes.json());
        }

        const usageRes = await fetch('https://www.skriptflo.com/api/payments/usage', {
          headers: { 'Authorization': `Bearer ${api.getToken()}` }
        });
        if (usageRes.ok) {
          setUsage(await usageRes.json());
        }
      }
    } catch (error) {
      console.error('Failed to load pricing data:', error);
    } finally {
      setLoading(false);
    }
  }

  async function verifyPayment(txRef: string) {
    try {
      const res = await fetch(`https://www.skriptflo.com/api/payments/verify/${txRef}`, {
        headers: { 'Authorization': `Bearer ${api.getToken()}` }
      });
      const data = await res.json();
      if (data.status === 'success') {
        alert('Payment successful! Your subscription is now active.');
        loadData();
      }
    } catch (error) {
      console.error('Payment verification failed:', error);
    }
  }

  async function handleSubscribe(planId: string, selectedBillingCycle = billingCycle) {
    if (!isAuthenticated) {
      const returnTo = `/pricing?plan=${encodeURIComponent(planId)}&billingCycle=${encodeURIComponent(selectedBillingCycle)}`;
      navigate(`/auth?redirect=${encodeURIComponent(returnTo)}`);
      return;
    }

    if (planId === 'free') {
      navigate('/dashboard');
      return;
    }

    setProcessing(planId);
    try {
      const res = await fetch('https://www.skriptflo.com/api/payments/initiate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${api.getToken()}`
        },
        body: JSON.stringify({
          planId,
          billingCycle: selectedBillingCycle
        })
      });

      const data = await res.json();
      const checkoutUrl = data.checkout_url || data.checkoutUrl;

      if (!res.ok) {
        alert(data.error || 'Failed to initiate payment');
        return;
      }

      if (checkoutUrl) {
        window.location.href = checkoutUrl;
      } else if (data.error) {
        alert(data.error);
      } else {
        alert('Payment could not be started. Please try again or contact support.');
      }
    } catch (error: any) {
      alert(error.message || 'Failed to initiate payment');
    } finally {
      setProcessing(null);
    }
  }

  useEffect(() => {
    if (authLoading || !isAuthenticated || resumedCheckout.current) return;
    const planId = searchParams.get('plan');
    const requestedCycle = searchParams.get('billingCycle');
    if (!planId || planId === 'free') return;
    const cycle = requestedCycle === 'yearly' ? 'yearly' : 'monthly';
    resumedCheckout.current = true;
    void handleSubscribe(planId, cycle);
  }, [authLoading, isAuthenticated, searchParams]);

  const formatPrice = (plan: any, cycle: 'monthly' | 'yearly', curr: 'MWK' | 'USD') => {
    if (curr === 'MWK') {
      return cycle === 'yearly' 
        ? `MK ${plan.price_yearly_mwk?.toLocaleString() || 0}`
        : `MK ${plan.price_monthly_mwk?.toLocaleString() || 0}`;
    } else {
      return cycle === 'yearly'
        ? `$${plan.price_yearly_usd || 0}`
        : `$${plan.price_monthly_usd || 0}`;
    }
  };

  const getYearlySavings = (plan: any, curr: 'MWK' | 'USD') => {
    if (curr === 'MWK') {
      const savings = (plan.price_monthly_mwk * 12) - plan.price_yearly_mwk;
      return `Save MK ${savings.toLocaleString()}`;
    } else {
      const savings = (plan.price_monthly_usd * 12) - plan.price_yearly_usd;
      return `Save $${savings}`;
    }
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#030712]">
        <Loader2 className="animate-spin text-primary" size={40} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#030712] text-slate-900 dark:text-slate-50">
      {/* Header */}
      <header className="border-b bg-background/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-bold text-xl">
            <div className="bg-gradient-to-br from-primary to-purple-600 text-white p-1.5 rounded-lg">
              <Film size={20} />
            </div>
            <span>ScriptFlow</span>
          </Link>
          <div className="flex items-center gap-4">
            {isAuthenticated ? (
              <Button variant="outline" onClick={() => navigate('/dashboard')}>
                Back to Dashboard
              </Button>
            ) : (
              <>
                <Button variant="ghost" onClick={() => navigate('/auth')}>Login</Button>
                <Button onClick={() => navigate('/auth')}>Get Started</Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="pt-16 pb-12 text-center">
        <div className="max-w-3xl mx-auto px-6">
          <Badge className="mb-4" variant="secondary">Simple Pricing</Badge>
          <h1 className="text-4xl md:text-5xl font-bold mb-4">
            Choose Your <span className="text-primary">Production Plan</span>
          </h1>
          <p className="text-lg text-muted-foreground mb-8">
            Start for free, upgrade when you need more power. No credit card required.{" "}
            <Link to="/docs" className="text-primary underline underline-offset-2">Read the docs</Link>.
          </p>

          {/* Billing Toggle */}
          <div className="flex items-center justify-center gap-4 mb-6">
            <span className={`text-sm ${billingCycle === 'monthly' ? 'font-bold' : 'text-muted-foreground'}`}>
              Monthly
            </span>
            <button
              onClick={() => setBillingCycle(b => b === 'monthly' ? 'yearly' : 'monthly')}
              className={`relative w-14 h-7 rounded-full transition-colors ${billingCycle === 'yearly' ? 'bg-primary' : 'bg-muted'}`}
            >
              <span className={`absolute top-1 w-5 h-5 rounded-full bg-white transition-transform ${billingCycle === 'yearly' ? 'translate-x-8' : 'translate-x-1'}`} />
            </button>
            <span className={`text-sm ${billingCycle === 'yearly' ? 'font-bold' : 'text-muted-foreground'}`}>
              Yearly
            </span>
            {billingCycle === 'yearly' && (
              <Badge variant="default" className="bg-green-600">Save 17%</Badge>
            )}
          </div>

          {/* Currency Toggle */}
          <div className="flex items-center justify-center gap-2">
            <Button 
              variant={currency === 'MWK' ? 'default' : 'outline'} 
              size="sm"
              onClick={() => setCurrency('MWK')}
            >
              MWK (Malawi)
            </Button>
            <Button 
              variant={currency === 'USD' ? 'default' : 'outline'} 
              size="sm"
              onClick={() => setCurrency('USD')}
            >
              USD (International)
            </Button>
          </div>
        </div>
      </section>

      {/* Pricing Cards */}
      <section className="pb-20">
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-start">
            {plans.map((plan) => {
              const isCurrent = subscription?.plan_id === plan.id;
              const isPopular = plan.id === 'pro';
              const tierIcons: Record<string, any> = {
                free: Film,
                starter: Crown,
                pro: Award,
                studio: Gem,
              };
              const TierIcon = tierIcons[plan.id] || Film;
              const tierColors: Record<string, string> = {
                free: 'text-slate-500',
                starter: 'text-blue-500',
                pro: 'text-yellow-500',
                studio: 'text-purple-500',
              };
              const borderColors: Record<string, string> = {
                free: 'border-slate-200 dark:border-slate-700',
                starter: 'border-blue-200 dark:border-blue-800',
                pro: 'border-yellow-200 dark:border-yellow-800',
                studio: 'border-purple-200 dark:border-purple-800',
              };
              const badgeColors: Record<string, string> = {
                free: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
                starter: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
                pro: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300',
                studio: 'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300',
              };

              const price = currency === 'MWK'
                ? billingCycle === 'yearly' ? plan.price_yearly_mwk : plan.price_monthly_mwk
                : billingCycle === 'yearly' ? plan.price_yearly_usd : plan.price_monthly_usd;
              const monthlyPrice = currency === 'MWK' ? plan.price_monthly_mwk : plan.price_monthly_usd;
              const yearlyPrice = currency === 'MWK' ? plan.price_yearly_mwk : plan.price_yearly_usd;
              const savings = (monthlyPrice * 12) - yearlyPrice;

              return (
                <Card 
                  key={plan.id} 
                  className={`relative ${isPopular ? 'border-2 shadow-2xl scale-105' : ''} ${borderColors[plan.id]}`}
                >
                  {isPopular && (
                    <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                      <Badge className="bg-gradient-to-r from-primary to-purple-600 text-white px-6 py-1.5 text-sm font-bold shadow-lg">
                        <Star size={14} className="mr-1" /> Most Popular
                      </Badge>
                    </div>
                  )}

                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-2xl flex items-center gap-2">
                        <TierIcon className={`${tierColors[plan.id]}`} size={24} /> {plan.name}
                      </CardTitle>
                      <Badge className={badgeColors[plan.id]}>
                        {plan.id === 'free' ? 'Free' : plan.id === 'starter' ? '$9.99/mo' : plan.id === 'pro' ? '$19.99/mo' : '$35/mo'}
                      </Badge>
                    </div>
                    <CardDescription>{plan.description}</CardDescription>
                    <div className="pt-4">
                      <span className="text-5xl font-black">
                        {currency === 'MWK' ? `MK ${price.toLocaleString()}` : `$${price}`}
                      </span>
                      <span className="text-muted-foreground">/{billingCycle === 'yearly' ? 'year' : 'month'}</span>
                      {billingCycle === 'yearly' && savings > 0 && (
                        <div className="text-sm text-green-600 font-semibold mt-1">
                          Save {currency === 'MWK' ? `MK ${savings.toLocaleString()}` : `$${savings}`} ({Math.round(savings / (monthlyPrice * 12) * 100)}% off)
                        </div>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    {/* Script Writing */}
                    <div>
                      <h4 className="font-semibold text-sm uppercase tracking-wider text-primary mb-3 flex items-center gap-2">
                        <FileText size={16} /> Script Writing
                      </h4>
                      <ul className="space-y-2">
                        {plan.featureList.filter(f => 
                          f.toLowerCase().includes('script') || 
                          f.toLowerCase().includes('format') || 
                          f.toLowerCase().includes('export') ||
                          f.toLowerCase().includes('backup') ||
                          f.toLowerCase().includes('auto-save')
                        ).slice(0, 5).map((item) => (
                          <li key={item} className="flex items-center gap-2 text-sm">
                            <Check size={16} className={`${tierColors[plan.id]} shrink-0`} />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* AI Features */}
                    <div>
                      <h4 className="font-semibold text-sm uppercase tracking-wider text-primary mb-3 flex items-center gap-2">
                        <Sparkles size={16} /> AI Features
                      </h4>
                      <ul className="space-y-2">
                        {plan.featureList.filter(f => 
                          f.toLowerCase().includes('ai') || 
                          f.toLowerCase().includes('scene') ||
                          f.toLowerCase().includes('autocomplete') ||
                          f.toLowerCase().includes('dialogue') ||
                          f.toLowerCase().includes('character') ||
                          f.toLowerCase().includes('priority')
                        ).slice(0, 5).map((item) => (
                          <li key={item} className="flex items-center gap-2 text-sm">
                            <Check size={16} className={`${tierColors[plan.id]} shrink-0`} />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Telegram Bot */}
                    <div>
                      <h4 className="font-semibold text-sm uppercase tracking-wider text-primary mb-3 flex items-center gap-2">
                        <Bot size={16} /> Telegram Bot
                      </h4>
                      <ul className="space-y-2">
                        {plan.featureList.filter(f => 
                          f.toLowerCase().includes('telegram') || 
                          f.toLowerCase().includes('chat') ||
                          f.toLowerCase().includes('history')
                        ).slice(0, 4).map((item) => (
                          <li key={item} className="flex items-center gap-2 text-sm">
                            <Check size={16} className={`${tierColors[plan.id]} shrink-0`} />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Collaboration */}
                    {plan.features.collaboration && (
                      <div>
                        <h4 className="font-semibold text-sm uppercase tracking-wider text-primary mb-3 flex items-center gap-2">
                          <Users size={16} /> Collaboration
                        </h4>
                        <ul className="space-y-2">
                          {plan.featureList.filter(f => 
                            f.toLowerCase().includes('collaborat') || 
                            f.toLowerCase().includes('role') ||
                            f.toLowerCase().includes('comment') ||
                            f.toLowerCase().includes('version')
                          ).slice(0, 4).map((item) => (
                            <li key={item} className="flex items-center gap-2 text-sm">
                              <Check size={16} className={`${tierColors[plan.id]} shrink-0`} />
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Limitations for free tier */}
                    {plan.limitations.length > 0 && (
                      <div className="border-t pt-4">
                        <h4 className="font-semibold text-sm uppercase tracking-wider text-red-500 mb-3">Limitations</h4>
                        <ul className="space-y-2">
                          {plan.limitations.slice(0, 4).map((item) => (
                            <li key={item} className="flex items-center gap-2 text-sm text-muted-foreground">
                              <X size={16} className="text-red-400 shrink-0" />
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </CardContent>
                  <CardFooter className={`flex-col gap-3 ${isPopular ? 'bg-primary/5' : ''}`}>
                    <Button 
                      variant={isPopular ? 'default' : 'outline'}
                      className="w-full h-12 font-semibold"
                      onClick={() => handleSubscribe(plan.id)}
                      disabled={processing === plan.id || isCurrent}
                    >
                      {processing === plan.id ? (
                        <><Loader2 className="animate-spin mr-2" size={20} /> Processing...</>
                      ) : isCurrent ? (
                        'Current Plan'
                      ) : plan.id === 'free' ? (
                        'Get Started Free'
                      ) : (
                        `Upgrade to ${plan.name}`
                      )}
                    </Button>
                    {plan.id !== 'free' && (
                      <p className="text-xs text-muted-foreground text-center">
                        Pay via Airtel Money, TNM Mpamba, Card, or Bank Transfer
                      </p>
                    )}
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Upgrade Triggers */}
      <section className="py-16 border-t bg-muted/30">
        <div className="max-w-4xl mx-auto px-6">
          <h2 className="text-2xl font-bold text-center mb-8">When Should You Upgrade?</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { icon: FileText, trigger: 'More than 1 script', desc: 'Need multiple projects' },
              { icon: Sparkles, trigger: 'More than 3 scene generations/month', desc: 'Heavy AI usage' },
              { icon: MessageSquare, trigger: 'More than 30 chat messages/day', desc: 'Active Telegram usage' },
              { icon: Users, trigger: 'Collaboration features', desc: 'Working with a team' },
              { icon: Clock, trigger: 'Conversation history', desc: 'Need to save chats' },
              { icon: ShieldCheck, trigger: 'Weekly backups', desc: 'Protect your work' },
            ].map((item) => (
              <div key={item.trigger} className="bg-background border rounded-lg p-4 text-center">
                <item.icon className="mx-auto mb-2 text-primary" size={24} />
                <div className="font-semibold">{item.trigger}</div>
                <div className="text-sm text-muted-foreground">{item.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Competitive Advantage */}
      <section className="py-16">
        <div className="max-w-4xl mx-auto px-6">
          <h2 className="text-2xl font-bold text-center mb-8">Why ScriptFlow?</h2>
          <div className="space-y-4">
            {[
              { competitor: 'Final Draft', price: '$250 one-time', advantage: 'AI-powered, cloud-based, affordable monthly' },
              { competitor: 'WriterDuet', price: '$11.99/month', advantage: 'African narrative support, Telegram bot included' },
              { competitor: 'Celtx', price: '$20/month', advantage: 'Better AI, cheaper, mobile integration' },
            ].map((item) => (
              <div key={item.competitor} className="flex items-center justify-between bg-background border rounded-lg p-4">
                <div>
                  <div className="font-semibold">{item.competitor}</div>
                  <div className="text-sm text-muted-foreground">{item.price}</div>
                </div>
                <div className="flex items-center gap-2 text-primary">
                  <Check size={20} />
                  <span className="text-sm font-medium">{item.advantage}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Special Offers */}
      <section className="py-16 border-t bg-gradient-to-br from-primary/5 to-purple-500/5">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <h2 className="text-2xl font-bold mb-8">Special Offers</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { title: 'Early Adopter', discount: '50% off for 3 months', desc: 'First 100 users' },
              { title: 'Referral Bonus', discount: 'Free month', desc: 'For every 3 referrals' },
              { title: 'Student Discount', discount: '50% off', desc: 'With .edu email' },
              { title: 'FAMA Members', discount: 'Special discount', desc: 'Film Association members' },
            ].map((offer) => (
              <div key={offer.title} className="bg-background border rounded-lg p-4">
                <div className="font-bold text-primary">{offer.title}</div>
                <div className="text-lg font-semibold">{offer.discount}</div>
                <div className="text-sm text-muted-foreground">{offer.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 border-t">
        <div className="max-w-4xl mx-auto px-6 text-center text-sm text-muted-foreground">
          <p>© 2026 ScriptFlow AI. All rights reserved. Made for visionaries.</p>
          <p className="mt-2">Payments processed securely via PayChangu</p>
        </div>
      </footer>
    </div>
  );
}
