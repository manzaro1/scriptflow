"use client";

import React from 'react';

const PrivacyPolicy = () => {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-6 py-20 prose dark:prose-invert">
        <h1 className="text-4xl font-black mb-8">Privacy Policy</h1>
        <p className="text-muted-foreground">Last updated: November 2026</p>

        <section className="mt-12 space-y-6">
          <h2 className="text-2xl font-bold text-foreground">1. Information We Collect</h2>
          <p>We collect information you provide directly to us when you create an account, upload scripts, or communicate with us. This may include your name, email, and billing information.</p>
          <p>We also collect optional marketing consent and date of birth for age verification purposes.</p>

          <h2 className="text-2xl font-bold text-foreground">2. How We Use Your Information</h2>
          <p>We use your information to provide, maintain, and improve our services, including the generation of AI insights and storyboards based on your narrative inputs.</p>

          <h2 className="text-2xl font-bold text-foreground">3. Data Security</h2>
          <p>We take reasonable measures to protect your personal information and creative content from unauthorized access, use, or disclosure. Passwords are hashed using scrypt with per-user random salts. All data is transmitted over HTTPS.</p>

          <h2 className="text-2xl font-bold text-foreground">4. Subprocessors</h2>
          <p>We use the following subprocessors to process your data:</p>
          <ul>
            <li><strong>NVIDIA</strong> — AI model processing via NVIDIA NIM API (data is anonymized before processing)</li>
            <li><strong>Google Cloud</strong> — Infrastructure hosting and storage</li>
            <li><strong>Vercel</strong> — Application deployment and hosting</li>
            <li><strong>SendGrid</strong> — Email delivery for transactional and marketing communications</li>
          </ul>
          <p>For more information about each subprocessor's privacy practices, please refer to their respective privacy policies.</p>

          <h2 className="text-2xl font-bold text-foreground">5. Your Rights (GDPR)</h2>
          <p>Under the General Data Protection Regulation (GDPR), you have the right to:</p>
          <ul>
            <li><strong>Access</strong> — Request a copy of your personal data (Article 20)</li>
            <li><strong>Erasure</strong> — Request deletion of your account and all associated data (Article 17)</li>
            <li><strong>Rectification</strong> — Request correction of inaccurate data</li>
            <li><strong>Portability</strong> — Export your data in a machine-readable format</li>
            <li><strong>Withdraw consent</strong> — Revoke marketing consent at any time</li>
          </ul>
          <p>To exercise these rights, visit your dashboard at <a href="/profile?tab=privacy" className="text-primary">/profile?tab=privacy</a> for data export, account deletion, and marketing consent management. Or contact us at <a href="mailto:help@scriptflow.io" className="text-primary">help@scriptflow.io</a>.</p>

          <h2 className="text-2xl font-bold text-foreground">6. Data Retention</h2>
          <p>We retain your data for as long as your account is active. Sessions expire after 1 hour. API keys expire after 90 days. Password reset tokens expire after 1 hour.</p>

          <h2 className="text-2xl font-bold text-foreground">7. Data Breach Notification</h2>
          <p>In the event of a personal data breach, we will notify the relevant supervisory authority within 72 hours of becoming aware of the breach, as required by GDPR Article 33. We will also notify affected users without undue delay when the breach is likely to result in a high risk to their rights and freedoms.</p>

          <h2 className="text-2xl font-bold text-foreground">8. International Transfers</h2>
          <p>Your data may be processed outside the European Economic Area (EEA) by our subprocessors (NVIDIA, Google Cloud, Vercel). We ensure appropriate safeguards are in place, including Standard Contractual Clauses where required.</p>

          <h2 className="text-2xl font-bold text-foreground">9. Children's Privacy</h2>
          <p>Our service is not intended for children under 16. We do not knowingly collect personal data from children. If we become aware that we have collected data from a child without parental consent, we will delete it promptly.</p>

          <h2 className="text-2xl font-bold text-foreground">10. Data Processing Agreement</h2>
          <p>If you are an enterprise or institutional user, we will sign a data processing agreement (DPA) upon request. The DPA identifies the processor, the categories of data processed, the security measures in place, and your rights under Article 28 of GDPR.</p>
          <p>To request a DPA, email <a href="mailto:help@scriptflow.io" className="text-primary">help@scriptflow.io</a>.</p>

          <h2 className="text-2xl font-bold text-foreground">11. Data Breach Reporting</h2>
          <p>If you suspect a personal data breach, please report it immediately to <a href="mailto:help@scriptflow.io" className="text-primary">help@scriptflow.io</a>. We will investigate and notify the relevant supervisory authority within 72 hours as required by Article 33.</p>
        </section>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
