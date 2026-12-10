import XCTest

final class SharedWorkspaceTests: XCTestCase {
    func testBundledWorkspaceAndNativeHealthWithoutReadingSamples() {
        let app = XCUIApplication()
        app.launch()
        let entry = app.buttons["openFitSharedWorkspace"]
        XCTAssertTrue(entry.waitForExistence(timeout: 15))
        entry.tap()
        let web = app.webViews.firstMatch
        XCTAssertTrue(web.waitForExistence(timeout: 15))
        let start = web.buttons["ابدئي الآن"]
        if start.waitForExistence(timeout: 6) { start.tap() }

        let switchToArabic = web.buttons["Navigation language: English or Arabic"]
        let switchToEnglish = web.buttons["لغة التنقل: العربية أو الإنجليزية"]
        if switchToArabic.exists { switchToArabic.tap() }
        XCTAssertTrue(switchToEnglish.waitForExistence(timeout: 10))
        switchToEnglish.tap()
        XCTAssertTrue(web.buttons["Today"].waitForExistence(timeout: 10))

        let health = app.buttons["openNativeHealth"]
        health.tap()
        let closeSheet = app.buttons["تم"]
        XCTAssertTrue(closeSheet.waitForExistence(timeout: 10))
        closeSheet.tap()
        app.buttons["returnToNativeFit"].tap()
        XCTAssertTrue(entry.waitForExistence(timeout: 10))

        app.terminate()
        app.launch()
        entry.tap()
        XCTAssertTrue(app.webViews.firstMatch.buttons["Today"].waitForExistence(timeout: 12))
        XCTAssertFalse(app.webViews.firstMatch.buttons["ابدئي الآن"].exists)
    }
}
