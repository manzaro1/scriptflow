import React, { useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Film,
  Sparkles,
  BrainCircuit,
  Zap,
  CheckCircle2,
  Users,
  ArrowRight,
  ShieldCheck,
  Globe,
  Star,
  Download,
  Monitor,
  Smartphone,
  Laptop,
  HardDrive,
  Wifi,
  WifiOff,
  Apple,
  Terminal,
  Wand2,
  MessageSquare,
  LayoutTemplate
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useAuth } from "@/hooks/use-auth";
import { motion, useInView } from "framer-motion";
import { Loader2 } from "lucide-react";

const fadeInUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

const staggerContainer = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.12 },
  },
};

function AnimatedSection({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  return (
    <motion.div
      ref={ref}
      initial="hidden"
      animate={inView ? "visible" : "hidden"}
      variants={staggerContainer}
      className={className}
    >
      {children}
    </motion.div>
  );
}

const Landing = () => {
  const navigate = useNavigate();
  const { isAuthenticated, loading } = useAuth();

  useEffect(() => {
    const scrollToHash = () => {
      const id = window.location.hash.slice(1);
      if (!id) return;
      window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 300);
    };
    scrollToHash();
    window.addEventListener('hashchange', scrollToHash);
    return () => window.removeEventListener('hashchange', scrollToHash);
  }, []);

  const handleProductClick = (path: string) => {
    if (isAuthenticated) {
      navigate(path);
    } else {
      navigate('/auth');
    }
  };

  const featureCards = [
    {
      icon: BrainCircuit,
      title: "Character DNA Sync",
      description: "Define deep character profiles. AI checks dialogue and behavior against each character's voice across your draft.",
      gradient: "from-primary/15 to-violet-500/10",
      iconColor: "text-primary",
    },
    {
      icon: Sparkles,
      title: "AI Storyboard Engine",
      description: "Turn action lines into visual shot ideas and cinematic breakdowns to plan scenes before production.",
      gradient: "from-violet-500/15 to-fuchsia-500/10",
      iconColor: "text-violet-500",
    },
    {
      icon: Zap,
      title: "Live Production Sheets",
      description: "Generate call sheets and breakdowns that stay connected to your script as scenes evolve.",
      gradient: "from-amber-500/15 to-orange-500/10",
      iconColor: "text-amber-500",
    },
  ];

  const aiTools = [
    { icon: Wand2, title: "Brainstorm", desc: "Shape loglines, beats, and story concepts from a rough idea." },
    { icon: MessageSquare, title: "Character Chat", desc: "Pressure-test voices by talking to your characters in context." },
    { icon: LayoutTemplate, title: "Coverage & Polish", desc: "Get feedback on scenes, dialogue, and structure without leaving the flow." },
  ];

  const proofPoints = [
    { title: "Industry-style formatting", desc: "Scene headings, action, character, dialogue, and parentheticals in a focused screenplay editor." },
    { title: "Character consistency tools", desc: "Use character profiles and AI chat to keep voices aligned across scenes." },
    { title: "From script to plan", desc: "Move from draft to storyboard ideas and production breakdowns without switching apps." },
  ];

  const workflowSteps = [
    { step: "01", title: "Draft", desc: "Write scenes in a clean screenplay layout." },
    { step: "02", title: "Develop", desc: "Brainstorm, test character voices, and polish dialogue." },
    { step: "03", title: "Visualize", desc: "Turn moments into storyboard shots and production notes." },
  ];

  const faqs = [
    { q: "Is ScriptFlow free to start?", a: "Yes. The Hobbyist plan is free and lets you start with core writing tools. Paid plans unlock higher limits and more advanced AI/production features." },
    { q: "Do I need a credit card to try it?", a: "No. You can create an account and start writing without adding a credit card." },
    { q: "What can I do with AI in ScriptFlow?", a: "You can brainstorm ideas, chat with characters, get dialogue/scene feedback, and generate storyboard-related assistance where available." },
    { q: "Can I use ScriptFlow offline?", a: "The desktop app is designed for offline-friendly writing with sync when you are back online. The web app requires an internet connection." },
    { q: "Will my script stay private?", a: "ScriptFlow is designed to keep your work under your control. Review the Privacy Policy for details on data handling and account information." },
  ];

  const desktopFeatures = [
    { icon: HardDrive, title: "Full Offline Access", desc: "Write and organize scripts without internet. Local-first storage keeps work available." },
    { icon: Wifi, title: "Cloud Sync", desc: "Sync changes when you're back online so web and desktop stay aligned." },
    { icon: Monitor, title: "Native Performance", desc: "A focused desktop experience with fast startup and smooth editing." },
    { icon: ShieldCheck, title: "Secure by Default", desc: "Your work stays under your control with protected local and synced data." },
    { icon: Laptop, title: "Cross-Platform", desc: "Native apps for Windows, macOS, and Linux." },
    { icon: Download, title: "Simple Updates", desc: "Install once and keep current with release builds." },
  ];

  const downloadLinks = [
    { platform: "Windows", icon: Monitor, href: "https://github.com/manzaro1/scriptflow-releases/releases/download/v0.3.34-path-aware-installer-launch/ScriptFlow-Setup-0.3.34.exe", desc: "NSIS Installer (.exe)", accent: "from-sky-500/20 to-blue-500/10 text-sky-500 ring-sky-500/20" },
    { platform: "macOS (Intel)", icon: Apple, href: "https://github.com/manzaro1/scriptflow-releases/releases", desc: "Browse releases", accent: "from-slate-400/20 to-zinc-500/10 text-slate-500 dark:text-slate-300 ring-slate-400/20" },
    { platform: "macOS (Apple Silicon)", icon: Apple, href: "https://github.com/manzaro1/scriptflow-releases/releases", desc: "Browse releases", accent: "from-violet-500/20 to-fuchsia-500/10 text-violet-500 ring-violet-500/20" },
    { platform: "Linux", icon: Terminal, href: "https://github.com/manzaro1/scriptflow-releases/releases", desc: "Browse releases", accent: "from-amber-500/20 to-orange-500/10 text-amber-500 ring-amber-500/20" },
  ];

  const trackCta = (label: string) => {
    if (typeof window !== "undefined") {
      (window as any).dataLayer = (window as any).dataLayer || [];
      (window as any).dataLayer.push({ event: "landing_cta_click", label, path: window.location.pathname });
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#030712] text-slate-900 dark:text-slate-50 selection:bg-primary selection:text-primary-foreground font-sans">
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 border-b bg-background/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 font-bold text-xl" aria-label="ScriptFlow home">
            <div className="bg-gradient-to-br from-primary to-purple-600 text-white p-1.5 rounded-lg shadow-lg shadow-primary/25">
              <Film size={22} />
            </div>
            <span className="tracking-tight">ScriptFlow</span>
          </Link>
          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-muted-foreground">
            <a href="#features" className="hover:text-primary transition-colors">Features</a>
            <a href="#ai" className="hover:text-primary transition-colors">AI Tools</a>
            <a href="/pricing" className="hover:text-primary transition-colors">Pricing</a>
            <a href="#faq" className="hover:text-primary transition-colors">FAQ</a>
            <a href="#desktop" className="hover:text-primary transition-colors">Desktop</a>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {isAuthenticated ? (
              <Button onClick={() => { trackCta('nav_dashboard'); navigate('/dashboard'); }} className="shadow-md shadow-primary/20">Dashboard</Button>
            ) : (
              <>
                <Button variant="ghost" className="hidden sm:inline-flex" onClick={() => { trackCta('nav_login'); navigate('/auth'); }}>Log in</Button>
                <Button onClick={() => { trackCta('nav_get_started'); navigate('/auth'); }} className="shadow-md shadow-primary/20">Get started</Button>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-28 sm:pt-32 pb-20 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(124,58,237,0.10),transparent_55%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(124,58,237,0.18),transparent_55%)] pointer-events-none" />
        <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-primary/10 blur-[120px] rounded-full pointer-events-none" />
        <div className="absolute top-24 right-1/4 w-[420px] h-[420px] bg-fuchsia-600/10 blur-[120px] rounded-full pointer-events-none" />

        <div className="max-w-7xl mx-auto px-6 relative">
          <motion.div
            className="text-center max-w-3xl mx-auto space-y-7"
            initial="hidden"
            animate="visible"
            variants={staggerContainer}
          >
            <motion.div variants={fadeInUp} transition={{ duration: 0.5 }}>
              <Badge variant="secondary" className="px-4 py-1.5 text-xs font-semibold uppercase tracking-wider bg-primary/10 text-primary border-primary/20">
                Screenwriting, storyboards, and production prep
              </Badge>
            </motion.div>

            <motion.h1
              variants={fadeInUp}
              transition={{ duration: 0.6 }}
              className="text-5xl md:text-7xl font-black tracking-tight leading-[1.05] text-balance"
            >
              Write the script.{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-purple-500 to-fuchsia-500">
                Build the production.
              </span>
            </motion.h1>

            <motion.p
              variants={fadeInUp}
              transition={{ duration: 0.5 }}
              className="text-lg md:text-xl text-muted-foreground leading-relaxed max-w-2xl mx-auto text-pretty"
            >
              ScriptFlow helps you draft screenplays, develop characters, generate storyboards, and turn scenes into practical production documents in one workspace.
            </motion.p>

            <motion.div
              variants={fadeInUp}
              transition={{ duration: 0.5 }}
              className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2"
            >
              <Button
                size="lg"
                className="h-12 px-7 text-base font-semibold gap-2 shadow-lg shadow-primary/25 w-full sm:w-auto"
                onClick={() => { trackCta('hero_primary'); handleProductClick('/dashboard'); }}
              >
                {isAuthenticated ? 'Open Dashboard' : 'Start writing free'}
                <ArrowRight size={18} />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-12 px-7 text-base w-full sm:w-auto"
                onClick={() => { trackCta('hero_secondary'); document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' }); }}
              >
                See how it works
              </Button>
            </motion.div>

            <motion.div
              variants={fadeInUp}
              transition={{ duration: 0.5 }}
              className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-2 text-sm text-muted-foreground"
            >
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-green-500" />
                No credit card required
              </div>
              <div className="flex items-center gap-2">
                <Globe size={16} className="text-primary" />
                Web and desktop
              </div>
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-amber-500" />
                AI tools built in
              </div>
            </motion.div>
          </motion.div>

          {/* Editor Preview */}
          <motion.div
            initial={{ opacity: 0, y: 32 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.4 }}
            className="mt-16 md:mt-20 relative max-w-5xl mx-auto"
          >
            <div className="absolute -inset-2 bg-gradient-to-r from-primary/30 via-purple-500/20 to-fuchsia-500/20 rounded-3xl blur-xl opacity-60" />
            <div className="relative bg-background border rounded-2xl shadow-2xl overflow-hidden">
              <div className="bg-muted/40 border-b px-4 py-3 flex items-center gap-3">
                <div className="flex gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-red-400/80" />
                  <span className="w-3 h-3 rounded-full bg-yellow-400/80" />
                  <span className="w-3 h-3 rounded-full bg-green-400/80" />
                </div>
                <div className="mx-auto text-[11px] font-medium text-muted-foreground truncate">Script editor — The Final Blueprints</div>
                <div className="hidden sm:block w-12" />
              </div>
              <div className="grid lg:grid-cols-[1fr_260px]">
                <div className="p-6 sm:p-10 md:p-12 font-screenplay text-slate-800 dark:text-slate-200 text-sm sm:text-base leading-relaxed">
                  <p className="uppercase font-bold mb-6 tracking-wide">EXT. ABANDONED OBSERVATORY - DAWN</p>
                  <p className="mb-5">Snow drifts through the shattered dome. Sirens wail in the distance, closer than before.</p>
                  <p className="text-center w-full sm:w-2/3 mx-auto mb-1 mt-6 font-bold">ELARA</p>
                  <p className="text-center w-full sm:w-3/4 mx-auto mb-1 italic text-xs sm:text-sm">(breathless)</p>
                  <p className="text-center w-full sm:w-3/4 mx-auto mb-5">Go, Jax. They&apos;re nearly at the perimeter.</p>
                  <p className="text-center w-full sm:w-2/3 mx-auto mb-1 mt-6 font-bold">JAX</p>
                  <p className="text-center w-full sm:w-3/4 mx-auto">
                    I didn&apos;t come back for the blueprints, Elara. I came back for you.
                    <span className="inline-block w-[2px] h-[1em] bg-primary ml-1 animate-typewriter-cursor align-middle" />
                  </p>
                </div>
                <div className="border-t lg:border-t-0 lg:border-l bg-muted/20 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center gap-2 text-primary font-semibold text-xs uppercase tracking-wider">
                    <Sparkles size={14} />
                    Scene insight
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Jax&apos;s line reinforces his protective arc and raises emotional stakes before the turn.
                  </p>
                  <div className="rounded-lg border bg-background p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Character voice</span>
                      <span className="font-medium text-foreground">Consistent</span>
                    </div>
                    <div className="h-1.5 bg-primary/15 rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-primary to-purple-500 w-[92%] rounded-full" />
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground">Suggestion: hold a beat before the final line.</div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-24 bg-white dark:bg-slate-900/30">
        <div className="max-w-7xl mx-auto px-6">
          <AnimatedSection className="text-center max-w-2xl mx-auto mb-14 space-y-4">
            <motion.p variants={fadeInUp} className="text-sm font-semibold tracking-wide text-primary uppercase">Core workflow</motion.p>
            <motion.h2 variants={fadeInUp} transition={{ duration: 0.5 }} className="text-3xl md:text-5xl font-bold tracking-tight text-balance">
              From first draft to shoot-ready plan
            </motion.h2>
            <motion.p variants={fadeInUp} transition={{ duration: 0.5 }} className="text-muted-foreground text-lg text-pretty">
              Keep writing, visual planning, and production prep connected so ideas don&apos;t get lost between tools.
            </motion.p>
          </AnimatedSection>
          <AnimatedSection className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {featureCards.map((feature) => (
              <motion.div key={feature.title} variants={fadeInUp} transition={{ duration: 0.5 }}>
                <Card className="bg-slate-50/60 dark:bg-background/40 border-border/60 hover:border-primary/30 shadow-sm hover:shadow-lg hover:shadow-primary/5 transition-all duration-300 h-full">
                  <CardHeader className="space-y-4">
                    <div className={`bg-gradient-to-br ${feature.gradient} ${feature.iconColor} w-12 h-12 flex items-center justify-center rounded-xl ring-1 ring-black/5 dark:ring-white/10`}>
                      <feature.icon size={22} />
                    </div>
                    <div className="space-y-2">
                      <CardTitle className="text-xl">{feature.title}</CardTitle>
                      <CardDescription className="text-sm leading-relaxed">{feature.description}</CardDescription>
                    </div>
                  </CardHeader>
                </Card>
              </motion.div>
            ))}
          </AnimatedSection>
        </div>
      </section>

      {/* AI Tools */}
      <section id="ai" className="py-24">
        <div className="max-w-7xl mx-auto px-6">
          <AnimatedSection className="grid lg:grid-cols-[1.1fr_0.9fr] gap-10 items-center">
            <motion.div variants={fadeInUp} className="space-y-6">
              <p className="text-sm font-semibold tracking-wide text-primary uppercase">AI assistance</p>
              <h2 className="text-3xl md:text-5xl font-bold tracking-tight text-balance">AI tools that support the craft, not replace it</h2>
              <p className="text-lg text-muted-foreground leading-relaxed max-w-xl">
                Use ScriptFlow AI to explore ideas, test character voices, and get script feedback while you stay in control of the story.
              </p>
              <div className="grid sm:grid-cols-3 gap-4 pt-2">
                {aiTools.map((tool) => (
                  <div key={tool.title} className="rounded-xl border bg-background/60 p-4 space-y-2">
                    <tool.icon size={18} className="text-primary" />
                    <div className="font-semibold text-sm">{tool.title}</div>
                    <p className="text-sm text-muted-foreground leading-relaxed">{tool.desc}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Button onClick={() => { trackCta('ai_brainstorm'); handleProductClick('/brainstorm'); }} className="gap-2">
                  Try AI brainstorming <ArrowRight size={16} />
                </Button>
                <Button variant="outline" onClick={() => { trackCta('ai_open_workspace'); handleProductClick('/dashboard'); }}>Open workspace</Button>
              </div>
            </motion.div>

            <motion.div variants={fadeInUp} className="relative">
              <div className="absolute -inset-3 bg-gradient-to-br from-primary/20 via-purple-500/10 to-transparent blur-2xl rounded-3xl" />
              <Card className="relative bg-background/90 backdrop-blur border-border/70 shadow-xl">
                <CardHeader className="space-y-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">Scene insight</CardTitle>
                    <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20">Example</Badge>
                  </div>
                  <CardDescription>Illustrative feedback inside the editor</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <div className="rounded-lg border bg-muted/30 p-4 space-y-2">
                    <p className="font-medium">JAX&apos;s motivation reads clearly in this exchange.</p>
                    <p className="text-muted-foreground leading-relaxed">The dialogue reinforces his protective arc while raising the stakes for Elara&apos;s next decision. Consider a shorter beat before his final line to let the reveal land.</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg border p-3">
                      <div className="text-xs text-muted-foreground">Character consistency</div>
                      <div className="mt-1 font-semibold">Strong</div>
                    </div>
                    <div className="rounded-lg border p-3">
                      <div className="text-xs text-muted-foreground">Suggested action</div>
                      <div className="mt-1 font-semibold">Add a pause beat</div>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">Sample UI preview shown for illustration, not a user testimonial.</p>
                </CardContent>
              </Card>
            </motion.div>
          </AnimatedSection>
        </div>
      </section>

      {/* Product Proof / Workflow */}
      <section className="py-24 bg-white dark:bg-slate-900/30">
        <div className="max-w-7xl mx-auto px-6 space-y-14">
          <AnimatedSection className="grid lg:grid-cols-[0.95fr_1.05fr] gap-10 items-start">
            <motion.div variants={fadeInUp} className="space-y-5">
              <p className="text-sm font-semibold tracking-wide text-primary uppercase">How it works</p>
              <h2 className="text-3xl md:text-5xl font-bold tracking-tight text-balance">A practical workflow for screenwriters</h2>
              <p className="text-lg text-muted-foreground leading-relaxed">
                ScriptFlow is built around the steps writers actually take: drafting scenes, developing characters, and preparing visuals or breakdowns when the script is ready.
              </p>
              <div className="grid sm:grid-cols-3 gap-4 pt-2">
                {workflowSteps.map((item) => (
                  <div key={item.step} className="rounded-xl border bg-background/60 p-4 space-y-2">
                    <div className="text-xs font-bold tracking-wider text-primary">{item.step}</div>
                    <div className="font-semibold">{item.title}</div>
                    <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.div variants={fadeInUp}>
              <Card className="bg-background/70 border-border/70 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-xl">What you can do in ScriptFlow</CardTitle>
                  <CardDescription>Real product capabilities, no fabricated reviews</CardDescription>
                </CardHeader>
                <CardContent className="grid sm:grid-cols-1 gap-4">
                  {proofPoints.map((item) => (
                    <div key={item.title} className="flex gap-3 rounded-lg border p-4 bg-muted/20">
                      <CheckCircle2 size={18} className="text-primary shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-sm">{item.title}</div>
                        <p className="text-sm text-muted-foreground leading-relaxed mt-1">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </motion.div>
          </AnimatedSection>

          <AnimatedSection className="space-y-5">
            <motion.div variants={fadeInUp} className="space-y-2">
              <p className="text-sm font-semibold tracking-wide text-primary uppercase">Product preview</p>
              <h3 className="text-2xl md:text-3xl font-bold tracking-tight">Real screenshots from ScriptFlow</h3>
              <p className="text-muted-foreground max-w-3xl">Captured from the current ScriptFlow app experience (including a demo script and built-in sample storyboard) so you can see the workspace before signing in.</p>
            </motion.div>
            <motion.div variants={fadeInUp} className="grid md:grid-cols-2 gap-6">
              <div className="md:col-span-2 relative">
                <div className="absolute -inset-2 bg-gradient-to-r from-primary/20 via-purple-500/10 to-fuchsia-500/20 rounded-3xl blur-xl opacity-60" />
                <Card className="relative overflow-hidden border-border/70 shadow-xl">
                  <img src="/screenshots/editor-demo.png" alt="ScriptFlow script editor screenshot with a demo script" className="w-full h-auto" loading="lazy" />
                  <CardContent className="p-4 border-t bg-background/80">
                    <div className="font-semibold text-sm">Script editor</div>
                    <p className="text-sm text-muted-foreground mt-1">Real editor view showing a demo screenplay draft and writing layout.</p>
                  </CardContent>
                </Card>
              </div>
              <Card className="overflow-hidden border-border/70 shadow-sm">
                <img src="/screenshots/dashboard.png" alt="ScriptFlow dashboard screenshot" className="w-full h-auto" loading="lazy" />
                <CardContent className="p-4 border-t bg-background/80">
                  <div className="font-semibold text-sm">Workspace dashboard</div>
                  <p className="text-sm text-muted-foreground mt-1">Real dashboard view for managing scripts and starting new projects.</p>
                </CardContent>
              </Card>
              <Card className="overflow-hidden border-border/70 shadow-sm">
                <img src="/screenshots/storyboard-sample-real.png" alt="ScriptFlow sample storyboard screenshot" className="w-full h-auto" loading="lazy" />
                <CardContent className="p-4 border-t bg-background/80">
                  <div className="font-semibold text-sm">Sample storyboard</div>
                  <p className="text-sm text-muted-foreground mt-1">Real screenshot of ScriptFlow&apos;s built-in sample storyboard experience.</p>
                </CardContent>
              </Card>
            </motion.div>
          </AnimatedSection>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="scroll-mt-20 py-24 relative overflow-hidden bg-white dark:bg-slate-900/30">
        <div className="max-w-7xl mx-auto px-6">
          <AnimatedSection className="text-center max-w-2xl mx-auto mb-16 space-y-4">
            <motion.p variants={fadeInUp} className="text-sm font-semibold tracking-wide text-primary uppercase">Pricing</motion.p>
            <motion.h2 variants={fadeInUp} transition={{ duration: 0.5 }} className="text-3xl md:text-5xl font-bold tracking-tight">
              Simple plans for every stage
            </motion.h2>
            <motion.p variants={fadeInUp} transition={{ duration: 0.5 }} className="text-muted-foreground text-lg">
              Start free, then upgrade when you need more projects, AI, and production tools.
            </motion.p>
          </AnimatedSection>
          <AnimatedSection className="grid grid-cols-1 md:grid-cols-3 gap-8 items-center">
            {/* Free Tier */}
            <motion.div variants={fadeInUp} transition={{ duration: 0.5 }}>
              <Card className="border shadow-xl hover:shadow-2xl transition-shadow duration-300">
                <CardHeader>
                  <CardTitle className="text-xl">Hobbyist</CardTitle>
                  <CardDescription>Perfect for starting your journey.</CardDescription>
                  <div className="pt-4">
                    <span className="text-4xl font-black">$0</span>
                    <span className="text-muted-foreground">/mo</span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    {
                      [
                        "1 Active Script Project",
                        "Standard Script Editor",
                        "Basic Call Sheets",
                        "PDF Export"
                      ].map((item) => (
                        <div key={item} className="flex items-center gap-2 text-sm">
                          <CheckCircle2 size={16} className="text-green-500 shrink-0" />
                          {item}
                        </div>
                      ))}
                  </div>
                </CardContent>
                <CardFooter>
                  <Button variant="outline" className="w-full h-11" onClick={() => { trackCta('pricing_hobbyist'); handleProductClick('/dashboard'); }}>Get Started</Button>
                </CardFooter>
              </Card>
            </motion.div>

            {/* Pro Tier */}
            <motion.div variants={fadeInUp} transition={{ duration: 0.5 }}>
              <Card className="relative shadow-2xl scale-105 z-10 bg-background border-0 overflow-hidden">
                {/* Gradient border effect */}
                <div className="absolute inset-0 rounded-xl bg-gradient-to-b from-primary via-purple-500 to-fuchsia-500 p-[2px]">
                  <div className="h-full w-full rounded-[10px] bg-background" />
                </div>
                <div className="relative">
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2">
                    <Badge className="bg-gradient-to-r from-primary to-purple-600 text-white border-0 px-4 py-1 text-[10px] font-black uppercase tracking-widest shadow-lg shadow-primary/25">Most Popular</Badge>
                  </div>
                  <CardHeader>
                    <CardTitle className="text-xl flex items-center gap-2">
                      Production Pro
                      <Star size={16} className="text-yellow-500 fill-yellow-500" />
                    </CardTitle>
                    <CardDescription>Everything needed for serious creators.</CardDescription>
                    <div className="pt-4">
                      <span className="text-4xl font-black">$19</span>
                      <span className="text-muted-foreground">/mo</span>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      {
                        [
                          "Unlimited Projects",
                          "AI Character DNA Intelligence",
                          "AI Storyboard Generation (50/mo)",
                          "Pro Production Blueprint Export",
                          "Advanced Collaboration Tools",
                          "Custom Watermarking"
                        ].map((item) => (
                          <div key={item} className="flex items-center gap-2 text-sm">
                            <CheckCircle2 size={16} className="text-primary font-bold shrink-0" />
                            {item}
                          </div>
                        ))}
                    </div>
                  </CardContent>
                  <CardFooter>
                    <Button className="w-full h-11 font-bold shadow-lg shadow-primary/20" onClick={() => { trackCta('pricing_pro'); handleProductClick('/dashboard'); }}>Go Pro Now</Button>
                  </CardFooter>
                </div>
              </Card>
            </motion.div>

            {/* Studio Tier */}
            <motion.div variants={fadeInUp} transition={{ duration: 0.5 }}>
              <Card className="border shadow-xl hover:shadow-2xl transition-shadow duration-300">
                <CardHeader>
                  <CardTitle className="text-xl">Studio</CardTitle>
                  <CardDescription>For full production houses.</CardDescription>
                  <div className="pt-4">
                    <span className="text-4xl font-black">$49</span>
                    <span className="text-muted-foreground">/mo</span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    {
                      [
                        "Everything in Pro",
                        "Unlimited AI Storyboarding",
                        "Dedicated Production Overseer",
                        "Team Permissions Management",
                        "Priority Technical Support",
                        "SSO & API Access"
                      ].map((item) => (
                        <div key={item} className="flex items-center gap-2 text-sm">
                          <CheckCircle2 size={16} className="text-green-500 shrink-0" />
                          {item}
                        </div>
                      ))}
                  </div>
                </CardContent>
                <CardFooter>
                  <Button variant="outline" className="w-full h-11" onClick={() => { trackCta('pricing_studio'); handleProductClick('/dashboard'); }}>Contact Sales</Button>
                </CardFooter>
              </Card>
            </motion.div>
          </AnimatedSection>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-24">
        <div className="max-w-4xl mx-auto px-6">
          <AnimatedSection className="text-center mb-12 space-y-4">
            <motion.p variants={fadeInUp} className="text-sm font-semibold tracking-wide text-primary uppercase">FAQ</motion.p>
            <motion.h2 variants={fadeInUp} className="text-3xl md:text-5xl font-bold tracking-tight">Common questions</motion.h2>
            <motion.p variants={fadeInUp} className="text-lg text-muted-foreground">Clear answers about getting started, AI tools, and plans.</motion.p>
          </AnimatedSection>
          <AnimatedSection>
            <motion.div variants={fadeInUp}>
              <Accordion type="single" collapsible className="space-y-3">
                {faqs.map((item, i) => (
                  <AccordionItem
                    key={item.q}
                    value={`faq-${i}`}
                    className="border rounded-xl bg-background/70 border-border/70 px-5 data-[state=open]:border-primary/30 transition-colors"
                  >
                    <AccordionTrigger className="text-left text-base md:text-lg font-semibold hover:no-underline py-4">
                      {item.q}
                    </AccordionTrigger>
                    <AccordionContent className="text-sm md:text-base text-muted-foreground leading-relaxed pb-4">
                      {item.a}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </motion.div>
          </AnimatedSection>
        </div>
      </section>

      {/* Desktop App Section */}
      <section id="desktop" className="py-24">
        <div className="max-w-7xl mx-auto px-6">
          <AnimatedSection className="text-center max-w-3xl mx-auto mb-16 space-y-4">
            <motion.div variants={fadeInUp} transition={{ duration: 0.5 }}>
              <Badge variant="secondary" className="px-4 py-1.5 text-xs font-semibold uppercase tracking-wider bg-primary/10 text-primary border-primary/20">
                <Download size={12} className="mr-1.5" /> Desktop app
              </Badge>
            </motion.div>
            <motion.h2 variants={fadeInUp} transition={{ duration: 0.5 }} className="text-3xl md:text-5xl font-bold tracking-tight text-balance">
              Write anywhere. Sync when you&apos;re back online.
            </motion.h2>
            <motion.p variants={fadeInUp} transition={{ duration: 0.5 }} className="text-lg md:text-xl text-muted-foreground leading-relaxed">
              Use ScriptFlow in the browser or install the desktop app for a focused, offline-friendly writing setup.
            </motion.p>
          </AnimatedSection>

          {/* Features */}
          <AnimatedSection className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-16">
            {desktopFeatures.map((feature, i) => (
              <motion.div key={feature.title} variants={fadeInUp} transition={{ duration: 0.5 }}>
                <Card className="bg-background/50 border border-muted/30 hover:border-primary/20 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300 h-full">
                  <CardHeader>
                    <div className="bg-primary/10 text-primary w-12 h-12 flex items-center justify-center rounded-xl mb-4">
                      <feature.icon size={24} />
                    </div>
                    <CardTitle className="text-lg">{feature.title}</CardTitle>
                    <CardDescription className="text-sm leading-relaxed">{feature.desc}</CardDescription>
                  </CardHeader>
                </Card>
              </motion.div>
            ))}
          </AnimatedSection>

          {/* Download Cards */}
          <AnimatedSection className="space-y-6">
            <div className="text-center mb-8">
              <h3 className="text-2xl font-bold mb-2">Download for Your Platform</h3>
              <p className="text-muted-foreground">All builds are signed and notarized. Auto-updates enabled by default.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {downloadLinks.map((link, i) => (
                <motion.div key={link.platform} variants={fadeInUp} transition={{ duration: 0.5, delay: i * 0.1 }}>
                  <Card className="bg-background border border-muted/30 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/10 transition-all duration-300 h-full group">
                    <CardContent className="pt-6 pb-6 text-center space-y-4">
                      <div className={`mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br ${link.accent} ring-1 flex items-center justify-center`}>
                        <link.icon className="w-7 h-7" />
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-bold text-lg">{link.platform}</h4>
                        <p className="text-sm text-muted-foreground">{link.desc}</p>
                      </div>
                      <a
                        href={link.href}
                        className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 bg-primary text-primary-foreground rounded-lg font-semibold hover:bg-primary/90 transition-colors group"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Download size={18} />
                        Download
                      </a>
                      <p className="text-[11px] text-muted-foreground/60">Auto-updates via GitHub Releases</p>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </AnimatedSection>

          {/* Web App Note */}
          <AnimatedSection className="mt-16 p-8 bg-primary/5 border border-primary/10 rounded-2xl text-center">
            <Globe size={28} className="mx-auto text-primary mb-4" />
            <h3 className="text-xl font-bold mb-2">Prefer the Browser?</h3>
            <p className="text-muted-foreground mb-6 max-w-xl mx-auto">
              The web app at <a href="https://www.skriptflo.com" className="text-primary underline hover:text-primary/80">www.skriptflo.com</a> has all the same features. Desktop app is optional for offline work.
            </p>
            <Button variant="outline" className="gap-2" onClick={() => { trackCta('desktop_open_web'); handleProductClick('/dashboard'); }}>
              <Globe size={18} />
              Open Web App
            </Button>
          </AnimatedSection>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-16 md:py-20 bg-slate-50 dark:bg-[#030712] relative">
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" />
        <AnimatedSection className="max-w-7xl mx-auto px-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-10 md:gap-12">
          <motion.div variants={fadeInUp} transition={{ duration: 0.5 }} className="space-y-4">
            <div className="flex items-center gap-2 font-bold text-lg">
              <Film size={20} className="text-primary" />
              <span>ScriptFlow</span>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Screenwriting, AI assistance, and production planning in one workspace.
            </p>
          </motion.div>
          <motion.div variants={fadeInUp} transition={{ duration: 0.5 }} className="space-y-4">
            <h4 className="font-semibold text-sm">Product</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><a href="#features" className="hover:text-primary transition-colors">Features</a></li>
              <li><a href="#ai" className="hover:text-primary transition-colors">AI tools</a></li>
              <li><a href="/pricing" className="hover:text-primary transition-colors">Pricing</a></li>
              <li><a href="#faq" className="hover:text-primary transition-colors">FAQ</a></li>
              <li><Link to="/docs" className="hover:text-primary transition-colors">Docs</Link></li>
              <li><a href="#desktop" className="hover:text-primary transition-colors">Desktop app</a></li>
            </ul>
          </motion.div>
          <motion.div variants={fadeInUp} transition={{ duration: 0.5 }} className="space-y-4">
            <h4 className="font-semibold text-sm">Company</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link to="/about-us" className="hover:text-primary transition-colors">About</Link></li>
              <li><Link to="/careers" className="hover:text-primary transition-colors">Careers</Link></li>
              <li><Link to="/terms" className="hover:text-primary transition-colors">Terms</Link></li>
              <li><Link to="/privacy" className="hover:text-primary transition-colors">Privacy</Link></li>
              <li><Link to="/support" className="hover:text-primary transition-colors">Support</Link></li>
            </ul>
          </motion.div>
          <motion.div variants={fadeInUp} transition={{ duration: 0.5 }} className="space-y-4">
            <h4 className="font-semibold text-sm">Get started</h4>
            <p className="text-sm text-muted-foreground">Create an account to start writing and exploring AI tools.</p>
            <Button onClick={() => { trackCta('footer_get_started'); handleProductClick('/dashboard'); }} className="w-full sm:w-auto">
              {isAuthenticated ? 'Open dashboard' : 'Create free account'}
            </Button>
          </motion.div>
        </AnimatedSection>
        <div className="max-w-7xl mx-auto px-6 pt-10 mt-10 border-t text-center text-xs text-muted-foreground">
          &copy; 2026 ScriptFlow. All rights reserved.
        </div>
      </footer>
    </div>
  );
};

export default Landing;