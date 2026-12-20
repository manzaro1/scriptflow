import React, { Suspense, lazy } from "react";

function lazyWithRetry<T extends React.ComponentType<any>>(factory: () => Promise<{ default: T }>) {
  return lazy(async () => {
    const key = 'sf_chunk_reload';
    try {
      const mod = await factory();
      sessionStorage.removeItem(key);
      return mod;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isChunkError = /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk/i.test(msg);
      const alreadyReloaded = sessionStorage.getItem(key) === '1';
      if (isChunkError && !alreadyReloaded) {
        sessionStorage.setItem(key, '1');
        window.location.reload();
        // Return a never-resolving promise while reload happens
        return new Promise<{ default: T }>(() => {});
      }
      throw err;
    }
  });
}
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@/components/theme-provider";
import ErrorBoundary from "@/components/ErrorBoundary";
import AuthGuard from "./components/AuthGuard";
import { AuthProvider } from "./hooks/use-auth";
import CookieConsent from "./components/CookieConsent";
import { Loader2 } from "lucide-react";

// Eager-load lightweight pages
import Landing from "./pages/Landing";
import Campaign from "./pages/Campaign";
import AuthPage from "./pages/AuthPage";
import Login from "./pages/Login";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import ProfileSetup from "./pages/ProfileSetup";
import NotFound from "./pages/NotFound";

// Lazy-load heavy pages
const Index = lazyWithRetry(() => import("./pages/Index"));
const ScriptEditor = lazyWithRetry(() => import("./pages/ScriptEditor"));
const Profile = lazyWithRetry(() => import("./pages/Profile"));
const CallSheet = lazyWithRetry(() => import("./pages/CallSheet"));
const SceneBreakdown = lazyWithRetry(() => import("./pages/SceneBreakdown"));
const BudgetAnalysis = lazyWithRetry(() => import("./pages/BudgetAnalysis"));
const StoryboardPage = lazyWithRetry(() => import("./pages/StoryboardPage"));
const AboutUs = lazyWithRetry(() => import("./pages/AboutUs"));
const Careers = lazyWithRetry(() => import("./pages/Careers"));
const TermsOfService = lazyWithRetry(() => import("./pages/TermsOfService"));
const PrivacyPolicy = lazyWithRetry(() => import("./pages/PrivacyPolicy"));
const Support = lazyWithRetry(() => import("./pages/Support"));
const Admin = lazyWithRetry(() => import("./pages/Admin"));
const AIBrainstorm = lazyWithRetry(() => import("./pages/AIBrainstorm"));
const CharacterChatPage = lazyWithRetry(() => import("./pages/CharacterChatPage"));
const DialoguePolishPage = lazyWithRetry(() => import("./pages/DialoguePolishPage"));
const CoveragePage = lazyWithRetry(() => import("./pages/CoveragePage"));
import PricingPage from "./pages/PricingPage";
import DocsPage from "./pages/Docs";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const PageLoader = () => (
  <div className="h-screen w-screen flex items-center justify-center bg-background">
    <Loader2 className="animate-spin text-primary" size={32} />
  </div>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <TooltipProvider>
        <CookieConsent /><Toaster />
        <Sonner />
        <AuthProvider>
          <BrowserRouter>
            <ErrorBoundary>
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route path="/" element={<Landing />} />
                  <Route path="/auth" element={<AuthPage />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/forgot-password" element={<ForgotPassword />} />
                  <Route path="/reset-password" element={<ResetPassword />} />
                  <Route path="/profile-setup" element={<AuthGuard><ProfileSetup /></AuthGuard>} />

                  {/* Protected Routes */}
                  <Route path="/dashboard" element={<AuthGuard><Index /></AuthGuard>} />
                  <Route path="/editor" element={<AuthGuard><ScriptEditor /></AuthGuard>} />
                  <Route path="/profile" element={<AuthGuard><Profile /></AuthGuard>} />
                  <Route path="/call-sheet" element={<AuthGuard><CallSheet /></AuthGuard>} />
                  <Route path="/breakdown" element={<AuthGuard><SceneBreakdown /></AuthGuard>} />
                  <Route path="/budget" element={<AuthGuard><BudgetAnalysis /></AuthGuard>} />
                  <Route path="/storyboard" element={<AuthGuard><StoryboardPage /></AuthGuard>} />
                  <Route path="/storyboard/:scriptId" element={<AuthGuard><StoryboardPage /></AuthGuard>} />

                  {/* AI Tools */}
                  <Route path="/brainstorm" element={<AuthGuard><AIBrainstorm /></AuthGuard>} />
                  <Route path="/character-chat" element={<AuthGuard><CharacterChatPage /></AuthGuard>} />
                  <Route path="/dialogue-polish" element={<AuthGuard><DialoguePolishPage /></AuthGuard>} />
                  <Route path="/coverage" element={<AuthGuard><CoveragePage /></AuthGuard>} />

                  <Route path="/about-us" element={<AboutUs />} />
                  <Route path="/careers" element={<Careers />} />
                  <Route path="/terms" element={<TermsOfService />} />
                  <Route path="/privacy" element={<PrivacyPolicy />} />
                  <Route path="/campaigns" element={<Campaign />} />
                  <Route path="/support" element={<Support />} />
                  <Route path="/docs" element={<DocsPage />} />
                  <Route path="/pricing" element={<PricingPage />} />
                  <Route path="/admin" element={<AuthGuard><Admin /></AuthGuard>} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </ErrorBoundary>
          </BrowserRouter>
        </AuthProvider>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
