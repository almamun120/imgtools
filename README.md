# Image Tools (Android, Capacitor)
টুল: রিসাইজ, ক্রপ (আঙুলে টেনে + অনুপাত), কমপ্রেস, কনভার্ট, ঘোরান, এডিট (ব্রাইটনেস, কনট্রাস্ট, স্যাচুরেশন, হিউ, ব্লার, শার্পেন, ভিগনেট, নয়েজ, সাদা-কালো, সেপিয়া, নেগেটিভ), ওয়াটারমার্ক, ইমেজ→PDF। সব অফলাইন।

## লোকালি
npm install && node scripts/make-assets.mjs && npm run build
npx cap add android && node scripts/patch-android.mjs && npx capacitor-assets generate --android && npx cap sync android
cd android && ./gradlew assembleDebug

## GitHub Actions
- android-debug.yml: push/PR-এ debug APK (Artifacts)
- android-release.yml: `v*` ট্যাগে signed APK+AAB + GitHub Release
Secrets: KEYSTORE_BASE64, KEYSTORE_PASSWORD, KEY_ALIAS, KEY_PASSWORD
