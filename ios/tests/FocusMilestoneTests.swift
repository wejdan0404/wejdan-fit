import Foundation

@main
struct FocusMilestoneTests {
    static func main() throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(secondsFromGMT: 3 * 3600)!
        let now = calendar.date(from: .init(year: 2026, month: 12, day: 10, hour: 10))!
        let weekday = calendar.component(.weekday, from: now)
        let day = FocusState.practiceDay(weekday: weekday)
        let later = FocusDay(weekday: weekday, title: "Next", warmup: day.warmup, exercises: day.exercises, cooldown: day.cooldown)
        let plan = FocusPlan(id: UUID(), startDate: now, phases: [.init(startWeek: 0, days: [day]), .init(startWeek: 1, days: [later])])
        precondition(plan.valid)
        precondition(plan.day(on: now, calendar: calendar)?.title == day.title)
        let next = calendar.date(byAdding: .day, value: 7, to: now)!
        precondition(plan.nextPhase(on: next, after: 0, calendar: calendar) == 1)
        precondition(plan.day(on: next, calendar: calendar)?.title == day.title)
        precondition(plan.day(on: next, through: 1, calendar: calendar)?.title == later.title)
        precondition(plan.day(on: now.addingTimeInterval(-86400), calendar: calendar) == nil)
        precondition(plan.day(on: calendar.date(byAdding: .month, value: 6, to: now)!, calendar: calendar) == nil)

        var state = FocusState()
        let full = state.steps(for: day, short: false)!
        let short = state.steps(for: day, short: true)!
        precondition(full.count == 7 && full.first?.kind == .warmup && full.last?.kind == .cooldown)
        precondition(short.reduce(0) { $0 + $1.move.duration } <= 300)
        let slot = day.exercises[0]
        let alternative = slot.alternatives[0]
        precondition(state.steps(for: day, short: false, trial: (slot.id, alternative.id))?[1].move == alternative)
        precondition(state.selected(slot) == slot.primary)
        state.adopt(alternative.id, for: slot)
        precondition(state.selected(slot) == alternative)
        state.adopt(nil, for: slot)
        precondition(state.selected(slot) == slot.primary)
        let invalid = FocusDay(weekday: weekday, title: day.title, warmup: day.warmup, exercises: Array(day.exercises.prefix(4)), cooldown: day.cooldown)
        precondition(state.steps(for: invalid, short: false) == nil)
        let longWarmup = FocusDose(id: "long", name: "Sample", english: "Test", instruction: "Test only", equipment: "None", focus: "Test",
                                   sets: 1, dose: "Test", workSeconds: 300, restSeconds: 0, video: nil)
        let longDay = FocusDay(weekday: weekday, title: day.title, warmup: longWarmup, exercises: day.exercises, cooldown: day.cooldown)
        precondition(state.steps(for: longDay, short: true) == nil)

        let id = UUID()
        state.run = .init(id: id, title: day.title, steps: full, practice: false)
        state.finish(at: now)
        precondition(state.history.isEmpty && state.run != nil)
        state.run?.completeSet(at: now)
        precondition(state.run?.current?.kind == .exercise)
        state.run?.completeSet(at: now)
        state.run?.completeSet(at: now)
        precondition(state.run?.setsDone == 1 && state.run?.remaining(at: now) == 10)
        state.run?.togglePause(at: now.addingTimeInterval(4))
        state = try JSONDecoder().decode(FocusState.self, from: JSONEncoder().encode(state))
        precondition(state.run?.paused == true && state.run?.remaining(at: now.addingTimeInterval(40)) == 6)
        state.run?.togglePause(at: now.addingTimeInterval(40))
        precondition(state.run?.remaining(at: now.addingTimeInterval(44)) == 2)
        var time = now.addingTimeInterval(60)
        for _ in 0..<20 {
            state.run?.completeSet(at: time); time.addTimeInterval(500)
        }
        precondition(state.run?.didFinish == true)
        state.finish(at: time)
        state.finish(at: time)
        precondition(state.history.count == 1 && state.history[0].id == id && state.history[0].exercises.count == 5)
        state.run = .init(id: UUID(), title: day.title, steps: short, practice: true)
        for _ in 0..<20 { state.run?.completeSet(at: time); time.addTimeInterval(500) }
        state.finish(at: time)
        precondition(state.history.count == 1 && state.run == nil)

        precondition(BarcodeCatalog.gtin("٣٠١٧٦٢٠٤٢٢٠٠٣") == "3017620422003")
        precondition(BarcodeCatalog.gtin("3017620422004") == nil)
        precondition(BarcodeCatalog.gtin("https://example.com") == nil)
        let hit = Data(#"{"status":1,"product":{"product_name":"test","nutriments":{"energy-kcal_100g":"0"}}}"#.utf8)
        let noEnergy = Data(#"{"status":1,"product":{"product_name":"test","nutriments":{}}}"#.utf8)
        let notFound = Data(#"{"status":0}"#.utf8)
        let hitResult = try BarcodeCatalog.decode(hit)
        let noEnergyResult = try BarcodeCatalog.decode(noEnergy)
        let notFoundResult = try BarcodeCatalog.decode(notFound)
        precondition(hitResult?.per100 == 0 && noEnergyResult?.per100 == nil && notFoundResult == nil)
        print("PASS: scheduled days and approved progression; full/short stages; validation; isolated substitutions; rest/pause/restore; idempotent history; GTIN and no-data handling")
    }
}
