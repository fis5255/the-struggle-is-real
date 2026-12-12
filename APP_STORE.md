# Getting Struggle into the Apple App Store

The web app is wrapped as a native iOS app with Capacitor. Node.js is blocked on the work PC, so the
wrapper is built on GitHub's own Mac machines (`.github/workflows/ios-check.yml`), not locally.

## Done
- Capacitor config (`capacitor.config.json`, bundle id `com.fis5255.struggle`, change before first upload if you want another).
- `package.json` + a manual, unsigned build check workflow. It uses no secrets and publishes nothing.

## Needs you (I cannot do these)
1. **Apple Developer Program** enrollment, about $99/year, with your own Apple ID: https://developer.apple.com/programs/enroll/
   Individual enrollment is simplest. Approval can take from hours to days.
2. **App Store Connect**: create the app record (name "Struggle", bundle id above, primary language, category Health & Fitness or Medical-free "Lifestyle").
3. **Signing**: create an App Store Connect API key and a distribution certificate/profile. These go into GitHub repo *secrets* that you add yourself. Never paste them into chat.
4. Pay/enroll decisions, tax and banking forms (free apps still need agreements), age rating questionnaire, privacy "nutrition label" answers.

## Apple review risks to plan for
- **4.2 Minimum functionality**: pure website wrappers get rejected. Struggle works offline, stores data on device and has native-style features, but add real native value before submitting (local notifications for gentle reminders, haptics, Face ID app lock). Those need the Capacitor plugins and are a good next build.
- **1.4.1 / mental health**: must not give medical claims. Keep "not therapy" wording. Include the crisis resources (already there).
- **1.2 User-generated content**: only if Community is enabled. Needs reporting, blocking, moderation and contact info (built, but needs moderators first). Consider shipping v1 with Community OFF.
- **Donations (3.1.1)**: external donation links inside an iOS app can be rejected. Keep `DONATE_URL` empty in the App Store build.
- **Privacy policy URL**: https://fis5255.github.io/the-struggle-is-real/privacy.html
- **Support URL** is required: a page or email you control.
- **Screenshots** for required iPhone sizes, plus an app description.
- Service workers do not run in the native wrapper; the app already works without them (files are bundled).

## Order of work
1. Run the "iOS build check" workflow (GitHub > Actions > Run workflow). Fix anything it finds.
2. You enroll in the Developer Program.
3. Add native plugins (reminders, Face ID, haptics) and an App Store Connect signing workflow with your secrets.
4. TestFlight to your own phone, then submit for review.
