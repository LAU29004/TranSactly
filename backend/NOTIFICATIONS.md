# Centfluence notification setup

The API creates notification_preferences, notification_devices and notification_events on startup.
Deploy backend changes before the first workflow run. The existing PostgreSQL account needs permission
to create these tables. No Firebase key goes on Render or in the APK. Registration starts when a
signed-in client loads the notification centre provider. Inbox features work without Firebase.

## Android

1. In Firebase Console, use the project associated with the app's Google sign-in configuration.
   Register the Android app with package com.centfluence. Keep the existing signing fingerprints.
2. Download google-services.json and put it in TranSactlyApp/android/app/ before building.
   The Gradle plugin is conditional so missing config permits inbox-only builds.
   This file is gitignored. Supply it locally or via a secure build step for each APK.
3. Rebuild the signed app. In Profile > Notifications > Notification preferences, enable
   Push on this device and allow OS notifications. The app does not request SMS access.

## Sender

1. Enable Firebase Cloud Messaging API (HTTP v1) in the same project.
2. Use a dedicated service account with permission cloudmessaging.messages.create in that project.
   Keep its JSON private. Do not use the mobile configuration file as a server credential.
3. Under the repository Settings > Secrets and variables > Actions, add
   FIREBASE_SERVICE_ACCOUNT_JSON containing the whole service account JSON object.
   Keep the existing DATABASE_URL and SMTP secrets. Without the Firebase secret the scanner
   still creates inbox entries. Do not copy a service account to the mobile app or Git.
4. Optional AI selection uses a repository secret named GROQ_API_KEY plus a separate opt-in
   in Preferences. Without both, summaries use account totals alone. Only category labels
   and compared totals go to the model. It chooses one verified highlight by index.
   The app opens the Assistant with an editable question. No automatic chat submission.
5. The existing Budget emails workflow runs at minute 17 UTC each hour on main.
   Manual dispatch also runs the real email and notification jobs for all eligible users.
   Use the synthetic tests for local development instead. Check working-directory is backend.
   The scheduler does not wake Render. No new hosted worker, Firebase Functions or paid scheduler.
   GitHub Actions scheduling can be delayed. Stay within the free minutes for your account.

## Optional iOS

Register the actual signed bundle ID, add GoogleService-Info.plist to the centfluence target in
Xcode, configure Push Notifications capability and an APNs authentication key in Firebase,
and run pod install on macOS. Remote notifications background mode is declared in Info.plist.
An Apple developer account with push entitlement is required. Do not enroll in a paid plan
just to test Android.

## Behaviour

- Inbox shows the latest 100 entries for the authenticated account and active ledger.
  Taps resolve opaque IDs against that inbox. Missing or wrong-mode items open the inbox only.
- Preferences and monthly savings targets are per mode. Device registration is per account.
  Logout attempts to unbind the installation and delete its Firebase token.
  Private previews default to a generic message with no amount or merchant.
- Money > Customize alerts sets overrides per budget, separate from email alerts.
  Defaults are 50, 80 and 100 percent consumed, three days before expiry, overrun and completion.
  Enter e.g. 60, 85 consumed, 15, 5 remaining, 30, 7, 1 days before, monthly day 1.
  Equivalent thresholds share one event. Only the highest newly observed level is shown on a jump.
  A monthly day applies during the active date range and clips to the last day of a short month.
  Use 0 days before for the deadline itself. Completion runs the day after the deadline.
- Daily reminders are optional and Manual only. Savings track monthly recorded net income,
  not bank balances or automatic deposits. Subscription reminders are inferred from three
  similarly timed equal expenses. Anomalies and duplicates are suggestions to review.
- Calendar dates and quiet hours use Asia/Kolkata. Quiet hours hold pushes but the inbox
  is still updated. Unread events are eligible for push for 24 hours. Rejected tokens
  are removed and successful device deliveries are recorded. Delivery is best effort.
  Devices expire after 90 days without registration refresh.
- For a local offline check, from backend run
  python -B -m unittest discover -s tests -p test_notifications.py
  and from TranSactlyApp run npm test -- --runInBand __tests__/push.test.ts.
