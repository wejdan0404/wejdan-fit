import Foundation

struct FocusDose: Codable, Identifiable, Equatable {
    let id: String
    let name: String
    let english: String
    let instruction: String
    let equipment: String
    let focus: String
    let sets: Int
    let dose: String
    let workSeconds: Int
    let restSeconds: Int
    let video: URL?
    var valid: Bool {
        [id, name, english, instruction, equipment, focus, dose].allSatisfy {
            !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        } && (1...20).contains(sets) && (1...3600).contains(workSeconds) && (0...3600).contains(restSeconds)
            && (video.map { $0.scheme?.lowercased() == "https" && $0.host != nil } ?? true)
    }
    var duration: Int { workSeconds * sets + restSeconds * (sets - 1) }
}

struct FocusSlot: Codable, Identifiable {
    var id: String { primary.id }
    let primary: FocusDose
    let alternatives: [FocusDose]
    var valid: Bool {
        let all = [primary] + alternatives
        return all.allSatisfy { $0.valid && $0.focus == primary.focus }
            && Set(all.map(\.id)).count == all.count
    }
}

struct FocusDay: Codable {
    /// Calendar weekday: Sunday = 1, Saturday = 7.
    let weekday: Int
    let title: String
    let warmup: FocusDose
    let exercises: [FocusSlot]
    let cooldown: FocusDose
    var valid: Bool {
        (1...7).contains(weekday) && !title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && warmup.valid && cooldown.valid && exercises.count == 5 && exercises.allSatisfy(\.valid)
            && Set(exercises.map(\.id)).count == exercises.count
    }
}

struct FocusPhase: Codable {
    let startWeek: Int
    let days: [FocusDay]
    var valid: Bool {
        (0...25).contains(startWeek) && !days.isEmpty && days.count <= 6
            && days.allSatisfy(\.valid) && Set(days.map(\.weekday)).count == days.count
    }
}

struct FocusPlan: Codable {
    let id: UUID
    let startDate: Date
    let phases: [FocusPhase]
    var valid: Bool {
        !phases.isEmpty && phases.count <= 26 && phases.first?.startWeek == 0
            && phases.allSatisfy(\.valid) && phases.map(\.startWeek) == Array(Set(phases.map(\.startWeek))).sorted()
    }
    func nextPhase(on date: Date, after approvedWeek: Int, calendar: Calendar = Calendar(identifier: .gregorian)) -> Int? {
        let start = calendar.startOfDay(for: startDate)
        guard let end = calendar.date(byAdding: .month, value: 6, to: start), date < end,
              let days = calendar.dateComponents([.day], from: start, to: calendar.startOfDay(for: date)).day, days >= 0 else { return nil }
        return phases.first { $0.startWeek > approvedWeek && $0.startWeek <= days / 7 }?.startWeek
    }
    func day(on date: Date, through approvedWeek: Int = 0, calendar: Calendar = Calendar(identifier: .gregorian)) -> FocusDay? {
        let elapsed = calendar.dateComponents([.day], from: calendar.startOfDay(for: startDate), to: calendar.startOfDay(for: date)).day ?? -1
        guard elapsed >= 0, let end = calendar.date(byAdding: .month, value: 6, to: calendar.startOfDay(for: startDate)), date < end else { return nil }
        return phases.last(where: { $0.startWeek <= min(approvedWeek, elapsed / 7) })?.days.first(where: { $0.weekday == calendar.component(.weekday, from: date) })
    }
}

struct FocusStep: Codable, Equatable {
    enum Kind: String, Codable { case warmup, exercise, cooldown }
    let kind: Kind
    let move: FocusDose
}

struct FocusRun: Codable, Identifiable {
    let id: UUID
    let title: String
    let steps: [FocusStep]
    let practice: Bool
    var index = 0
    var setsDone = 0
    var paused = false
    var restUntil: Date?
    var pausedRest: TimeInterval?
    var didFinish: Bool { index == steps.count }
    var current: FocusStep? { steps.indices.contains(index) ? steps[index] : nil }
    var duration: Int { steps.reduce(0) { $0 + $1.move.duration } }
    func remaining(at now: Date) -> TimeInterval { max(0, pausedRest ?? restUntil?.timeIntervalSince(now) ?? 0) }

    mutating func completeSet(at now: Date) {
        guard !paused, let step = current, remaining(at: now) == 0 else { return }
        setsDone += 1
        if setsDone >= step.move.sets {
            index += 1; setsDone = 0; restUntil = nil
        } else {
            restUntil = now.addingTimeInterval(Double(step.move.restSeconds))
        }
    }

    mutating func togglePause(at now: Date) {
        if paused {
            restUntil = pausedRest.map { now.addingTimeInterval($0) }
            pausedRest = nil
        } else {
            pausedRest = remaining(at: now)
            restUntil = nil
        }
        paused.toggle()
    }
}

struct FocusHistory: Codable, Identifiable {
    let id: UUID
    let title: String
    let date: Date
    let exercises: [FocusDose]
}

struct FocusState: Codable {
    var plan: FocusPlan?
    var run: FocusRun?
    var substitutions: [String: String] = [:]
    var history: [FocusHistory] = []
    var approvedWeek: Int?

    func selected(_ slot: FocusSlot) -> FocusDose {
        slot.alternatives.first { $0.id == substitutions[slot.id] } ?? slot.primary
    }
    mutating func adopt(_ id: String?, for slot: FocusSlot) {
        if let id, slot.alternatives.contains(where: { $0.id == id }) { substitutions[slot.id] = id }
        else if id == nil { substitutions.removeValue(forKey: slot.id) }
    }
    func steps(for day: FocusDay, short: Bool, trial: (slot: String, move: String)? = nil) -> [FocusStep]? {
        guard day.valid else { return nil }
        let moves = day.exercises.map { slot in
            if let trial, trial.slot == slot.id,
               let candidate = slot.alternatives.first(where: { $0.id == trial.move }) { return candidate }
            return selected(slot)
        }
        let warmup = FocusStep(kind: .warmup, move: day.warmup)
        let cooldown = FocusStep(kind: .cooldown, move: day.cooldown)
        let available = 300 - warmup.move.duration - cooldown.move.duration
        let chosen: [FocusDose]
        if short {
            var prefix: [FocusDose] = []
            var used = 0
            for move in moves {
                guard used + move.duration <= available else { break }
                prefix.append(move); used += move.duration
            }
            guard !prefix.isEmpty else { return nil }
            chosen = prefix
        } else { chosen = moves }
        return [warmup] + chosen.map { FocusStep(kind: .exercise, move: $0) } + [cooldown]
    }
    mutating func finish(at now: Date) {
        guard let run, run.didFinish else { return }
        if !run.practice && !history.contains(where: { $0.id == run.id }) {
            history.append(.init(id: run.id, title: run.title, date: now,
                                 exercises: run.steps.filter { $0.kind == .exercise }.map(\.move)))
        }
        self.run = nil
    }

    static func practiceDay(weekday: Int) -> FocusDay {
        func sample(_ name: String, _ id: String, _ sets: Int = 1) -> FocusDose {
            .init(id: id, name: name, english: "Interface sample", instruction: "اضغطي الزر لاختبار الانتقال. هذا مثال على الواجهة وليس حركة مطلوبة.",
                  equipment: "ما تحتاجين أي أدوات للتجربة", focus: "واجهة تجريبية", sets: sets, dose: "تجربة الزر",
                  workSeconds: 15, restSeconds: 10, video: nil)
        }
        let exercises = (1...5).map { number in
            FocusSlot(primary: sample("تمرين تجريبي \(number)", "demo-\(number)", 2),
                      alternatives: [sample("بديل تجريبي", "alternative-\(number)", 2)])
        }
        return .init(weekday: weekday, title: "تجربة الواجهة", warmup: sample("مرحلة الإحماء", "warm"),
                     exercises: exercises, cooldown: sample("مرحلة الاستطالة", "cool"))
    }
}
