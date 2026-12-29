import { useRoomBackground } from '@/hooks/useRoomBackground';
import React from 'react';
import { Shield } from 'lucide-react';

const EFFECTIVE_DATE = 'December 29, 2026';
const CONTACT_EMAIL = 'support@reelchess.org';
const APP_NAME = 'Mind Chess';
const APP_ID = 'io.mindchess.app';
const WEBSITE = 'mindchess.study';

export default function PrivacyPolicy() {
  useRoomBackground('room-privacy');
  return (
    <div className="p-6 md:p-10 max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-2">
        <Shield className="w-8 h-8 text-primary teal-text-glow shrink-0" />
        <h1 className="text-3xl md:text-4xl font-bold text-primary teal-text-glow">Privacy Policy</h1>
      </div>
      <p className="text-xs text-muted-foreground mb-8">Effective date: {EFFECTIVE_DATE}</p>

      <div className="space-y-8 text-foreground/90 leading-relaxed text-sm">

        <section>
          <h2 className="text-lg font-bold text-primary mb-2">1. Overview</h2>
          <p className="mb-2">{APP_NAME} ({APP_ID}) is an Android chess training app. This policy explains what the app collects, where it is stored, and how it is used. We do not sell your personal information, and the app contains no advertising.</p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-primary mb-2">2. Information We Collect</h2>
          <p className="mb-2"><strong>Account information:</strong> When you create an account we collect your email address, a display name and a password. Your password is handled by Firebase Authentication and is never visible to us. We also store your account ID and the date the account was created, in Firebase (Google).</p>
          <p className="mb-2"><strong>Progress and gameplay data:</strong> Your rating, XP, puzzle results, completed lessons, game history and app settings are stored on your device. We do not keep a copy of this data on our servers.</p>
          <p className="mb-2"><strong>Optional cloud backup:</strong> If you are signed in to Google Play Games, the app saves a backup copy of your progress as a Saved Game in your Google account through Google Play Games Services, so it can be restored on a new device or after reinstalling. We cannot read or access it; it is governed by Google's privacy policy.</p>
          <p className="mb-2"><strong>Purchase information:</strong> The Master's Vault purchase is processed by Google Play. We use RevenueCat to verify your purchase; RevenueCat receives your account ID and your purchase status. We never see or store your payment card details.</p>
          <p className="mb-2"><strong>AI Coach and Game Analysis (premium features):</strong> When you use these features, the text of your messages or the moves of the game you are analyzing are sent, together with a sign-in token that proves you are a premium user, to our server, which forwards them to Google's Gemini API to generate a response. We do not store the content of these requests. Our server is hosted by Railway.</p>
          <p className="mb-2"><strong>Crash and diagnostic data:</strong> We use Firebase Crashlytics to receive crash reports. These include technical information such as your device model, Android version, app version and an installation identifier. Crash reports do not include your chess data.</p>
          <p className="mb-2"><strong>Notifications:</strong> Daily reminders are scheduled on your device. No data is sent to create them.</p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-primary mb-2">3. How We Use Your Information</h2>
          <ul className="list-disc list-inside space-y-1 text-foreground/80 ml-2">
            <li>To create and maintain your account and sign you in</li>
            <li>To verify and unlock the premium features you have purchased</li>
            <li>To provide AI coaching and game analysis responses</li>
            <li>To back up your progress to your Google account, if you use Google Play Games</li>
            <li>To find and fix crashes and improve app stability</li>
          </ul>
        </section>
        <section>
          <h2 className="text-lg font-bold text-primary mb-2">4. Third-Party Services</h2>
          <ul className="list-disc list-inside space-y-1 text-foreground/80 ml-2">
            <li><strong>Firebase (Google):</strong> Authentication, account database and Crashlytics</li>
            <li><strong>Google Play Games Services:</strong> Optional cloud backup of your progress</li>
            <li><strong>Google Play Billing:</strong> Payment processing for the Master's Vault purchase</li>
            <li><strong>RevenueCat:</strong> Purchase management and entitlement verification</li>
            <li><strong>Google Gemini API:</strong> Generates AI coach and analysis responses</li>
            <li><strong>Railway:</strong> Hosts the server that relays AI requests</li>
          </ul>
          <p className="mt-2">The app does not include advertising or analytics SDKs. The {WEBSITE} website uses Google Analytics to measure visits to its pages; this applies to the website only.</p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-primary mb-2">5. Data Retention and Deletion</h2>
          <p className="mb-2">Account data is kept while your account is active. You can delete your data at any time:</p>
          <ul className="list-disc list-inside space-y-1 text-foreground/80 ml-2">
            <li><strong>Settings → Delete My Data</strong> erases your progress, game history and settings from your device and clears your cloud backup.</li>
            <li><strong>Settings → Delete Account</strong> deletes your account and the account records we hold, and also erases the data on your device and your cloud backup.</li>
            <li>Uninstalling the app removes the data on your device but does <em>not</em> delete your account or cloud backup; use the options above first.</li>
            <li>Purchase records held by Google Play and RevenueCat follow their own policies. Email us to request their removal. Requests by email are handled within 30 days.</li>
          </ul>
        </section>
        <section>
          <h2 className="text-lg font-bold text-primary mb-2">6. Data Security</h2>
          <p className="mb-2">Data sent between the app and our services is transmitted over HTTPS, and account data is stored in Firebase, which provides industry-standard security. We do not sell your data to third parties.</p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-primary mb-2">7. Children's Privacy</h2>
          <p className="mb-2">{APP_NAME} is not directed at children under the age of 13. We do not knowingly collect personal information from children under 13. If you believe a child has provided us with personal information, please contact us and we will delete it.</p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-primary mb-2">8. Changes to This Policy</h2>
          <p className="mb-2">If we update this policy, we will post the revised version at{' '}
            <span className="text-primary font-medium">{WEBSITE}/privacy-policy</span> and update the effective date at the top of this page. Continued use of the app after any changes constitutes acceptance of the updated policy.</p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-primary mb-2">9. Contact Us</h2>
          <p className="mb-2">If you have any questions about this policy, contact us at{' '}
            <span className="text-primary font-medium">{CONTACT_EMAIL}</span>.</p>
        </section>
      </div>

      <p className="text-xs text-muted-foreground mt-10 pt-6 border-t border-border">
        {APP_NAME} · {WEBSITE} · {APP_ID}
      </p>
    </div>
  );
}
