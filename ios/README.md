# Fit Wejdan · HealthKit device-validation app

This isolated iOS prototype reads real step totals through Apple's HealthKit API after explicit consent. It is not the GitHub Pages PWA, does not import the web workout history, and is not yet a shipping integration. The web preview remains demo-only.

## Install for the device test

On a Mac with Xcode and XcodeGen, run `cd ios && xcodegen generate`. Open FitSteps.xcodeproj, set a unique bundle ID and select a signing team with access to the HealthKit capability. In Signing & Capabilities verify HealthKit and use a real iPhone with existing Health step data. An equivalent SwiftUI iOS 16+ Xcode target may be configured manually with the Swift source, entitlement, and the Health share usage key from project.yml.

## Acceptance on the phone

1. Verify recent step entries in Apple Health, including that Huawei Health is actually writing recent steps if the watch contribution is in scope.
2. Open Fit Steps and choose the read connection. Grant Steps only on the iOS permission sheet. Revisit the app and use Refresh. Compare the same local calendar day and previous days to Apple Health. The result is the HealthKit cumulative statistic; do not imply Huawei-only steps or claim exact parity before measuring it.
3. Unavailable, no samples, rejected reads, and explicitly recorded zero must not be confused. Apple's read-privacy behavior can return no visible samples for a denied read, so the UI does not claim to distinguish those two cases.
4. Use Clear reading to remove in-memory daily values. Revoke system permission in Health separately, then verify readings do not appear on reload when there are no visible samples. Confirm no web calls or writes to Health. Also verify a date boundary and that a late read cannot repopulate the UI after clearing it.

No health records, account details, or logs are committed or sent over the network. There is no analytics, upload, token storage, background read, write request, or PWA data sharing.
