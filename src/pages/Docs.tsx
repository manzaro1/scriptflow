import { Link } from 'react-router-dom';
import { Film, ArrowLeft, BookOpen, Sparkles, CreditCard, Bot, Users, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

const sections = [
  {
    icon: BookOpen,
    title: 'Getting started',
    items: [
      'Create an account or sign in, then complete your profile (name, country, role) so scripts carry proper credits.',
      'From the dashboard, create a new script and start writing in the screenplay editor.',
      'Your work auto-saves. Export is available from the editor (Free plan: PDF).',
    ],
  },
  {
    icon: Sparkles,
    title: 'Writing & AI tools',
    items: [
      'Editor blocks: Scene Heading, Action, Character, Dialogue, Parenthetical, Transition.',
      'AI tools: Brainstorm (ideas/beats), Character Chat, Dialogue Polish, Coverage. Availability depends on your plan.',
      'Storyboards: generate shot ideas from scenes and plan visuals before production.',
    ],
  },
  {
    icon: CreditCard,
    title: 'Plans, limits & billing',
    items: [
      'Free plan includes: 1 script, 3 AI scene generations/month, 30 Telegram chat messages/day, PDF export. No AI autocomplete/dialogue feedback, no collaboration, no backups.',
      'When you hit a limit (e.g., create a 2nd script or exceed AI/message quota), the action is blocked and the app/API returns a clear “limit reached / upgrade” message with a link direction to Pricing. No automatic upgrade-email is sent; you choose when to upgrade.',
      'Starter/Pro/Studio raise limits and unlock collaboration, more AI, exports, and production features. See /pricing for current prices.',
      'Upgrades are paid via PayChangu checkout. After successful payment confirmation (webhook/verification), your plan updates automatically; you can confirm it in Settings → Bills.',
    ],
  },
  {
    icon: Users,
    title: 'Collaboration',
    items: [
      'Invite collaborators from a script/team settings (plan-dependent). Roles control view/edit access.',
      'Shared scripts appear in your dashboard.',
    ],
  },
  {
    icon: Bot,
    title: 'Telegram',
    items: [
      'Link your Telegram account from Profile settings to use the ScriptFlow bot.',
      'Telegram chat usage follows your plan’s daily message limit.',
    ],
  },
  {
    icon: AlertCircle,
    title: 'Common issues',
    items: [
      'Stuck on login after opening the site: sign in at /auth, then continue to /dashboard (or your redirect).',
      'Payment completed but plan not updated: confirm in Settings → Bills; plan changes only after PayChangu marks the transaction successful.',
      'Blank page / “Failed to fetch dynamically imported module”: refresh once to load the latest app build.',
      'Need help: use the Support page or contact support.',
    ],
  },
];

export default function Docs() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#030712] text-slate-900 dark:text-slate-50">
      <header className="border-b bg-background/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-bold text-xl">
            <div className="bg-gradient-to-br from-primary to-purple-600 text-white p-1.5 rounded-lg">
              <Film size={20} />
            </div>
            <span>ScriptFlow</span>
          </Link>
          <div className="flex items-center gap-2">
            <Button variant="ghost" asChild><Link to="/pricing">Pricing</Link></Button>
            <Button variant="outline" asChild><Link to="/dashboard">Dashboard</Link></Button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-12 space-y-8">
        <div className="space-y-3">
          <Button variant="ghost" size="sm" asChild className="-ml-2">
            <Link to="/"><ArrowLeft size={16} className="mr-1" /> Back to home</Link>
          </Button>
          <p className="text-sm font-semibold tracking-wide text-primary uppercase">Documentation</p>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight">ScriptFlow Docs</h1>
          <p className="text-muted-foreground max-w-2xl">
            Quick guides for writing, AI tools, plans, and troubleshooting. This page covers the essentials; details may evolve with the product.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {sections.map((s) => (
            <Card key={s.title} className="border-border/70">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <s.icon size={18} className="text-primary" />
                  {s.title}
                </CardTitle>
                <CardDescription>What to know</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground list-disc pl-5">
                  {s.items.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="bg-primary/5 border-primary/15">
          <CardContent className="p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="font-semibold">Need the full plan details?</p>
              <p className="text-sm text-muted-foreground">Compare limits and features on the pricing page.</p>
            </div>
            <Button asChild><Link to="/pricing">View pricing</Link></Button>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
