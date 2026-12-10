# Fit Wejdan · native iOS preview

This isolated SwiftUI app keeps the bundle ID `com.wejdan.fit.healthpreview` and the existing read-only HealthKit integration. It is independent of the GitHub Pages PWA and does not import its history.

Build 0.3.1 (7) adds Arabic Today / Workouts / Food / Progress tabs, on-device meal logging and a personal calorie goal, a manual hydration log with an optional personal goal, an activity log with a seven-day review, and user-created habits with local completion state. Food and hydration entries are stored separately from HealthKit readings. Habit choices, meal entries, water, and activity stay in this app's local storage; none of the supplied spreadsheets or personal health records are bundled or uploaded.

The supplied six-month plan and weekly workout table are marked as drafts for review. Their movement entries are options, not clinically approved prescriptions, and no movement is explicitly approved in the files. The workout tab therefore exposes the weekly split and blocks starting a session until movement names and doses are explicitly cleared by the user's clinician. Do not treat this gate as a completed workout feature.

The app does not yet provide the requested exercise-session flow, workout resume/rest timer, meal distribution ranges or templates, barcode/label scanner, custom summary-card ordering, cycle calendar, or weekly workout and HealthKit analytics. The seven-day activity review summarizes manually logged exercise only. The web app and `main` are unchanged.

## Install for the device test

On a Mac with Xcode and XcodeGen, run `cd ios && xcodegen generate`. Keep the bundle ID `com.wejdan.fit.healthpreview`; select a signing team with access to the HealthKit capability. In Signing & Capabilities verify HealthKit and use a real iPhone with existing Health step data. An equivalent SwiftUI iOS 16+ Xcode target may be configured manually with the Swift source, entitlement, and the Health share usage key from project.yml.

For this review, Xcode 16.2 built the app for the iPhone 16 Pro simulator with code signing disabled for the simulator build. The app was installed and opened in that simulator. No updated build was installed on a physical iPhone.

## Acceptance on the phone

1. Verify recent step entries in Apple Health, including that Huawei Health is actually writing recent steps if the watch contribution is in scope.
2. Open Fit Steps and choose the read connection. Grant Steps only on the iOS permission sheet. Revisit the app and use Refresh. Compare the same local calendar day and previous days to Apple Health. The result is the HealthKit cumulative statistic; do not imply Huawei-only steps or claim exact parity before measuring it.
3. Unavailable, no samples, rejected reads, and explicitly recorded zero must not be confused. Apple's read-privacy behavior can return no visible samples for a denied read, so the UI does not claim to distinguish those two cases.
4. Use Clear reading to remove in-memory daily values. Revoke system permission in Health separately, then verify readings do not appear on reload when there are no visible samples. Confirm no web calls or writes to Health. Also verify a date boundary and that a late read cannot repopulate the UI after clearing it.

No health records, account details, or logs are committed or sent over the network. There is no analytics, upload, token storage, background read, write request, or PWA data sharing.

## Native focus milestone (0.3.2 / 8)
- In «تماريني», «جرّبي واجهة التمرين» is a synthetic button-flow only. It never appears in fitness history.
- Real training requires a reviewed plan imported from Files as JSON. See [the schema](docs/focus-plan.md). No private workbook, inferred dosing, exercise clips, or health data is bundled. No automatic increase occurs by date alone.
- From Today, a single button opens the short session if one fits, or returns to the current session. The full session keeps all five exercises and both preparation/cooldown stages. Pausing persists the step and rest timer; completing an entire session records it locally once.
- Food label image recognition is local. An optional user-initiated barcode lookup sends the code to [Open Food Facts](https://openfoodfacts.github.io/openfoodfacts-server/api/ref-v2/) and does not save a meal until the user taps Save in the editor. Missing nutrition values remain missing; amounts taken from image text must be checked and entered.
- HealthKit stays read-only. Weekly charts and manual entries are separate. No permissions or bundle ID changed.

Run platform-independent checks with:
```sh
swiftc -o /tmp/fit-milestone ios/FitSteps/FocusTraining.swift ios/FitSteps/BarcodeCatalog.swift ios/tests/FocusMilestoneTests.swift
/tmp/fit-milestone
node tests/regression.js
```

## Shared workspace (0.3.3 / 9)
From the native Today screen, open «واجهة فيت المشتركة». This presents the exact bundled web sources in a full-width workspace; use the top controls to return to the original interface or open Apple Health in a native sheet. The native build and installed data remain on the same bundle identifier. The web workspace has its own store, separate from the GitHub Pages origin and from native workout, meal and habit stores. Nothing is migrated automatically. The website retains its existing storage key, and this change does not deploy the live site.

Run these from the repository root before opening a clean Xcode checkout:
```sh
bash scripts/stage-ios-web.sh
(cd ios && xcodegen generate)
open ios/FitSteps.xcodeproj
```

The shell can switch navigation between Arabic (RTL) and English (LTR); existing workout and log details are still Arabic. Bundled pages do not get any bridge to HealthKit, native app storage, or credentials. No real readings or demo step counts are rendered in the web workspace. The Apple Health toolbar button opens the read-only native Health flow. A real iPhone test is still required to confirm the final layout, sharing/import and on-device permission behavior.
