"use client";

import React from 'react';

const Support = () => {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-6 py-20 prose dark:prose-invert">
        <h1 className="text-4xl font-black mb-8">Support</h1>
        <p className="text-lg text-muted-foreground mb-8">
          Need help with ScriptFlow? We're here for you. Get in touch or explore the resources below.
        </p>

        <section className="mb-10">
          <h2 className="text-2xl font-bold text-foreground mb-4">Contact Us</h2>
          <p>
            For technical issues, billing questions, or general inquiries, reach out to us at{' '}
            <a href="mailto:support@scriptflow.ai" className="text-primary hover:underline">
              support@scriptflow.ai
            </a>
            . We aim to respond within 24–48 hours on business days.
          </p>
        </section>

        <section className="mb-10">
          <h2 className="text-2xl font-bold text-foreground mb-4">Frequently Asked Questions</h2>

          <h3 className="text-xl font-semibold text-foreground mt-6">How do I get started with ScriptFlow?</h3>
          <p>
            Sign up for a free account, verify your email, and start a new screenplay from scratch or use one of our templates. The AI will assist you as you write scene-by-scene.
          </p>

          <h3 className="text-xl font-semibold text-foreground mt-6">Is my screenplay data private?</h3>
          <p>
            Yes. Your screenplays and all associated data are private by default. We only use your content to power AI features within your account. See our{' '}
            <a href="/privacy" className="text-primary hover:underline">Privacy Policy</a> for full details.
          </p>

          <h3 className="text-xl font-semibold text-foreground mt-6">Can I collaborate with others on a script?</h3>
          <p>
            Yes. ScriptFlow supports real-time collaboration. Invite collaborators by email from the script editor and assign roles (viewer or editor).
          </p>

          <h3 className="text-xl font-semibold text-foreground mt-6">How does the AI scene generation work?</h3>
          <p>
            Based on your screenplay's genre, tone, and current plot, the AI can generate scene suggestions, character dialogue, and story beats. You retain full control to accept, edit, or discard any suggestion.
          </p>

          <h3 className="text-xl font-semibold text-foreground mt-6">What payment methods do you accept?</h3>
          <p>
            We accept all major credit and debit cards via Stripe. Subscription plans are billed monthly or annually.
          </p>

          <h3 className="text-xl font-semibold text-foreground mt-6">How do I cancel my subscription?</h3>
          <p>
            You can cancel anytime from your account settings. Your access continues until the end of your current billing period.
          </p>
        </section>

        <section className="mb-10">
          <h2 className="text-2xl font-bold text-foreground mb-4">Report a Bug</h2>
          <p>
            Found something that isn't working as expected? Please email us at{' '}
            <a href="mailto:support@scriptflow.ai" className="text-primary hover:underline">
              support@scriptflow.ai
            </a>{' '}
            with a description of the issue, the device and browser you're using, and steps to reproduce it. This helps us fix problems faster.
          </p>
        </section>

        <section className="mb-10">
          <h2 className="text-2xl font-bold text-foreground mb-4">Feature Requests</h2>
          <p>
            Have an idea for how we can improve ScriptFlow? We'd love to hear it. Send your suggestions to{' '}
            <a href="mailto:support@scriptflow.ai" className="text-primary hover:underline">
              support@scriptflow.ai
            </a>{' '}
            and we'll get back to you.
          </p>
        </section>
      </div>
    </div>
  );
};

export default Support;