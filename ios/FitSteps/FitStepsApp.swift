import SwiftUI
import HealthKit

@main
struct FitStepsApp: App {
    var body: some Scene {
        WindowGroup { FitRootView().environment(\.layoutDirection, .rightToLeft) }
    }
}

private enum FitTab: Hashable { case today, training, food, progress }

private struct FitRootView: View {
    @State private var selection: FitTab = .today
    var body: some View {
        TabView(selection: $selection) {
            StepsView(openTraining: { selection = .training }).tabItem { Label("اليوم", systemImage: "sun.max") }.tag(FitTab.today)
            SimpleTab(title: "تماريني", message: "جلساتك وخطتك تظهر هنا.", symbol: "figure.strengthtraining.traditional")
                .tabItem { Label("تماريني", systemImage: "figure.strengthtraining.traditional") }.tag(FitTab.training)
            SimpleTab(title: "أكلي", message: "سجّلي وجباتك وماءك هنا.", symbol: "fork.knife")
                .tabItem { Label("أكلي", systemImage: "fork.knife") }.tag(FitTab.food)
            ProgressTab().tabItem { Label("تقدّمي", systemImage: "chart.xyaxis.line") }.tag(FitTab.progress)
        }
        .tint(.teal)
    }
}

private struct SimpleTab: View {
    let title: String; let message: String; let symbol: String
    var body: some View {
        NavigationStack {
            VStack(spacing: 12) {
                Image(systemName: symbol).font(.largeTitle).foregroundStyle(.teal)
                Text(title).font(.title2.bold())
                Text(message).foregroundStyle(.secondary).multilineTextAlignment(.center)
            }.padding(32).frame(maxWidth: .infinity, maxHeight: .infinity)
                .navigationTitle(title)
        }
    }
}

private struct ProgressTab: View {
    var body: some View {
        NavigationStack {
            List {
                NavigationLink { HealthDataView() } label: {
                    Label("الأجهزة وبيانات صحتي", systemImage: "heart.text.square")
                }
                Text("تظهر المراجعة الأسبوعية بعد اكتمال سجلات التقدّم.").foregroundStyle(.secondary)
            }.navigationTitle("تقدّمي")
        }
    }
}

struct DailySteps: Identifiable {
    let day: Date
    let count: Int?
    var id: Date { day }
}

enum StepsState: Equatable {
    case disconnected, loading, unavailable, noVisibleSamples, loaded, failed
}

@MainActor
final class StepsModel: ObservableObject {
    @Published private(set) var state: StepsState = .disconnected
    @Published private(set) var days: [DailySteps] = []
    @Published private(set) var readAt: Date?
    private let store = HKHealthStore()
    private var requestID = UUID()

    var canRefresh: Bool {
        switch state {
        case .loaded, .noVisibleSamples, .failed: true
        default: false
        }
    }

    func disconnect() {
        requestID = UUID()
        days = []
        readAt = nil
        state = .disconnected
    }

    func read(requestAccess: Bool) async {
        guard state != .loading else { return }
        guard HKHealthStore.isHealthDataAvailable(),
              let steps = HKObjectType.quantityType(forIdentifier: .stepCount) else {
            state = .unavailable
            return
        }
        let id = UUID()
        requestID = id
        days = []
        readAt = nil
        state = .loading
        do {
            if requestAccess {
                // This asks for read access only. Completion does not imply that
                // the person granted permission to read.
                try await store.requestAuthorization(toShare: [], read: [steps])
            }
            guard id == requestID else { return }
            let now = Date()
            let calendar = Calendar.current
            let today = calendar.startOfDay(for: now)
            let first = calendar.date(byAdding: .day, value: -6, to: today) ?? today
            let filter = HKQuery.predicateForSamples(withStart: first, end: now)
            let query = HKStatisticsCollectionQueryDescriptor(
                predicate: HKSamplePredicate.quantitySample(type: steps, predicate: filter),
                options: .cumulativeSum,
                anchorDate: today,
                intervalComponents: DateComponents(day: 1)
            )
            let series = try await query.result(for: store)
            guard id == requestID else { return }
            days = (0..<7).compactMap { offset in
                guard let day = calendar.date(byAdding: .day, value: offset, to: first) else { return nil }
                let count = series.statistics(for: day)?.sumQuantity()?.doubleValue(for: .count())
                return DailySteps(day: day, count: count.flatMap { Int(exactly: $0.rounded()) })
            }
            readAt = Date()
            state = days.contains { $0.count != nil } ? .loaded : .noVisibleSamples
        } catch {
            guard id == requestID else { return }
            state = .failed
        }
    }
}

struct StepsView: View {
    let openTraining: () -> Void
    @StateObject private var model = StepsModel()

    var body: some View {
        NavigationStack {
            List {
                Section {
                    NavigationLink { CycleCalendarView() } label: {
                        Label("تقويم الدورة", systemImage: "calendar")
                    }
                    Button(action: openTraining) {
                        Label("ابدئي تمرين اليوم", systemImage: "figure.run")
                    }
                    .buttonStyle(.borderedProminent)
                }
                TodayHealthSummary(refreshSteps: { await model.read(requestAccess: false) })
                Section("خطوات اليوم") {
                    if let today = model.days.last, let count = today.count {
                        Text("\(count.formatted()) خطوة").font(.largeTitle).bold()
                    } else {
                        Text("لا توجد قراءة لليوم")
                    }
                    Text("المصدر: إجمالي «صحتي»، وقد يتضمن الساعة والآيفون.")
                        .foregroundStyle(.secondary)
                    if let readAt = model.readAt {
                        Text("وقت القراءة").foregroundStyle(.secondary)
                        Text(readAt.formatted(date: .abbreviated, time: .shortened))
                    }
                    stateMessage
                }
                if !model.days.isEmpty {
                    Section("آخر سبعة أيام") {
                        ForEach(model.days.reversed()) { entry in
                            LabeledContent(entry.day.formatted(date: .abbreviated, time: .omitted),
                                           value: entry.count?.formatted() ?? "لا بيانات")
                        }
                    }
                }
                Section("الأجهزة والربط") {
                    NavigationLink("الأجهزة وبيانات صحتي") { HealthDataView() }
                    Button("ربط «صحتي» وقراءة الخطوات") {
                        Task { await model.read(requestAccess: true) }
                    }.disabled(model.state == .loading || model.state == .unavailable)
                    if model.canRefresh {
                        Button("تحديث القراءة") { Task { await model.read(requestAccess: false) } }
                    }
                    if model.state != .disconnected && model.state != .unavailable {
                        Button("امسحي القراءة من فيت", role: .destructive) { model.disconnect() }
                    }
                    Text("القراءة على جهازك فقط. لإلغاء إذن القراءة، افتحي «صحتي» وغيري صلاحيات التطبيق.")
                        .foregroundStyle(.secondary)
                }
            }
            .navigationTitle("اليوم · فيت وجدان")
        }
    }

    @ViewBuilder private var stateMessage: some View {
        switch model.state {
        case .disconnected: Text("اضغطي ربط لقراءة الخطوات فقط.")
        case .loading: ProgressView("جارٍ قراءة الخطوات")
        case .unavailable: Text("قراءة «صحتي» غير متاحة على هذا الجهاز.")
        case .noVisibleSamples: Text("ما ظهرت قراءة. تحققي من وجود خطوات اليوم وإذن القراءة في «صحتي».")
        case .loaded: EmptyView()
        case .failed: Text("تعذّرت القراءة. تحققي من «صحتي» وجرّبي تحديثها.")
        }
    }
}


import SwiftUI
import HealthKit

private struct HealthMetric: Identifiable, Sendable {
    let id: String
    let name: String
    let unit: String?
    var type: HKSampleType? {
        if id == "Workout" { return HKObjectType.workoutType() }
        if unit != nil {
            return HKObjectType.quantityType(forIdentifier: .init(rawValue: "HKQuantityTypeIdentifier" + id))
        }
        return HKObjectType.categoryType(forIdentifier: .init(rawValue: "HKCategoryTypeIdentifier" + id))
    }
    static func q(_ id: String, _ name: String, _ unit: String) -> Self { .init(id: id, name: name, unit: unit) }
    static func c(_ id: String, _ name: String) -> Self { .init(id: id, name: name, unit: nil) }
}

private struct HealthGroup: Identifiable, Sendable {
    let id: String
    let metrics: [HealthMetric]
    static let all: [Self] = [
        .init(id: "الدورة الشهرية والأعراض", metrics: [
            .c("MenstrualFlow","تدفق الدورة"), .c("IntermenstrualBleeding","تبقيع بين الدورات"),
            .c("AbdominalCramps","تقلصات البطن"), .c("Bloating","الانتفاخ"),
            .c("BreastPain","ألم الثدي"), .c("Headache","الصداع"), .c("Fatigue","التعب"),
            .c("Acne","حب الشباب"), .c("MoodChanges","تغيّر المزاج"),
            .c("CervicalMucusQuality","إفرازات عنق الرحم"), .c("OvulationTestResult","سجلات اختبار الإباضة"),
            .q("BasalBodyTemperature","حرارة الجسم الأساسية","degC")
        ]),
        .init(id: "الحركة والتمارين", metrics: [
            .q("StepCount","الخطوات","count"), .q("DistanceWalkingRunning","مسافة المشي والجري","km"),
            .q("FlightsClimbed","الطوابق","count"), .q("AppleExerciseTime","دقائق التمرين","min"),
            .q("AppleStandTime","دقائق الوقوف","min"), .q("ActiveEnergyBurned","السعرات النشطة","kcal"),
            .q("BasalEnergyBurned","طاقة الراحة","kcal"), .c("Workout","سجل التمارين"),
            .q("WalkingSpeed","سرعة المشي","m/s"), .q("DistanceCycling","مسافة الدراجة","km")
        ]),
        .init(id: "النوم", metrics: [.c("SleepAnalysis","فترات النوم ومراحله")]),
        .init(id: "القلب والتنفس", metrics: [
            .q("HeartRate","نبض القلب","count/min"), .q("RestingHeartRate","نبض الراحة","count/min"),
            .q("WalkingHeartRateAverage","متوسط النبض أثناء المشي","count/min"),
            .q("HeartRateVariabilitySDNN","تغيّر نبض القلب","ms"),
            .q("RespiratoryRate","معدل التنفس","count/min"), .q("OxygenSaturation","تشبع الأكسجين","%"),
            .q("BloodPressureSystolic","الضغط الانقباضي","mmHg"), .q("BloodPressureDiastolic","الضغط الانبساطي","mmHg"),
            .q("VO2Max","اللياقة القلبية التنفسية","mL/kg*min")
        ]),
        .init(id: "القياسات", metrics: [
            .q("BodyMass","الوزن","kg"), .q("Height","الطول","cm"), .q("BodyMassIndex","مؤشر كتلة الجسم","count"),
            .q("BodyFatPercentage","نسبة الدهون","%"), .q("LeanBodyMass","كتلة الجسم الخالية من الدهون","kg"),
            .q("WaistCircumference","محيط الخصر","cm"), .q("BodyTemperature","حرارة الجسم","degC")
        ]),
        .init(id: "التغذية والماء", metrics: [
            .q("DietaryWater","الماء","mL"), .q("DietaryEnergyConsumed","السعرات الغذائية","kcal"),
            .q("DietaryProtein","البروتين","g"), .q("DietaryCarbohydrates","الكربوهيدرات","g"),
            .q("DietaryFatTotal","الدهون","g"), .q("DietaryFiber","الألياف","g"),
            .q("DietarySugar","السكر","g"), .q("DietarySodium","الصوديوم","mg"), .q("DietaryCaffeine","الكافيين","mg")
        ]),
        .init(id: "السمع والرفاه", metrics: [
            .q("HeartRateRecoveryOneMinute","تعافي النبض بعد دقيقة","count/min"),
            .q("HeadphoneAudioExposure","التعرّض لصوت السماعات","dBASPL"),
            .q("EnvironmentalAudioExposure","ضوضاء المحيط","dBASPL"),
            .c("MindfulSession","جلسات اليقظة"), .c("HandwashingEvent","سجلات غسل اليدين")
        ])
    ]
}

private struct HealthReading: Identifiable, Sendable {
    let id = UUID()
    let date: Date
    let value: String
}

@MainActor
private final class HealthReader: ObservableObject {
    @Published var readings: [String: [HealthReading]] = [:]
    @Published var failed: Set<String> = []
    @Published var busy = false
    @Published var ran = false
    @Published var authorizationError = false
    private let store = HKHealthStore()
    private var revision = UUID()

    func clear() {
        revision = UUID()
        readings = [:]
        failed = []
        busy = false
        ran = false
        authorizationError = false
    }

    func load(_ group: HealthGroup, request: Bool, todayOnly: Bool = false, latestOnly: Bool = false) async {
        guard !busy, HKHealthStore.isHealthDataAvailable() else { return }
        clear()
        busy = true
        let ticket = revision
        let supported = group.metrics.compactMap { m in m.type.map { (m, $0) } }
        let types = Set<HKObjectType>(supported.map { $0.1 })
        do {
            if request, !types.isEmpty { try await store.requestAuthorization(toShare: [], read: types) }
        } catch {
            if ticket == revision { authorizationError = true; busy = false }
            return
        }
        let now = Date()
        let period = group.id == "الدورة الشهرية والأعراض" ? 180 : 30
        let start = todayOnly ? Calendar.current.startOfDay(for: now) : (Calendar.current.date(byAdding: .day, value: -period, to: now) ?? now)
        let bounds = HKQuery.predicateForSamples(withStart: start, end: now, options: todayOnly ? .strictStartDate : [])
        var next: [String: [HealthReading]] = [:]
        var errors: Set<String> = []
        for (metric, type) in supported {
            guard ticket == revision else { return }
            guard !Task.isCancelled else { clear(); return }
            do {
                if latestOnly, let daily = DailyHealthTotal.metrics[metric.id], let quantity = type as? HKQuantityType {
                    next[metric.id] = try await dailySummary(quantity, metric: daily, now: now)
                } else if latestOnly && metric.id == "SleepAnalysis" {
                    next[metric.id] = try await sleepSummary(type: type, now: now)
                } else {
                    next[metric.id] = try await loadRows(metric, type: type, bounds: bounds, limit: (todayOnly || latestOnly) ? 1 : 15)
                }
            } catch {
                errors.insert(metric.id)
            }
        }
        guard ticket == revision && !Task.isCancelled else { return }
        readings = next
        failed = errors
        busy = false
        ran = true
    }


    private func dailySummary(_ type: HKQuantityType, metric: DailyHealthTotal, now: Date) async throws -> [HealthReading] {
        let day = Calendar.current.startOfDay(for: now)
        let filter = HKQuery.predicateForSamples(withStart: day, end: now)
        let descriptor = HKStatisticsCollectionQueryDescriptor(
            predicate: HKSamplePredicate.quantitySample(type: type, predicate: filter),
            options: .cumulativeSum, anchorDate: day, intervalComponents: DateComponents(day: 1)
        )
        let series = try await descriptor.result(for: store)
        guard let quantity = series.statistics(for: day)?.sumQuantity() else { return [] }
        let amount = quantity.doubleValue(for: metric.unit)
        guard amount.isFinite else { return [] }
        return [HealthReading(date: now, value: "\(amount.formatted(.number.precision(.fractionLength(0...1)))) \(metric.suffix)")]
    }

    private func sleepSummary(type: HKSampleType, now: Date) async throws -> [HealthReading] {
        let start = now.addingTimeInterval(-24 * 60 * 60)
        let bounds = HKQuery.predicateForSamples(withStart: start, end: now)
        return try await withCheckedThrowingContinuation { continuation in
            let query = HKSampleQuery(sampleType: type, predicate: bounds, limit: 512,
                sortDescriptors: [.init(key: HKSampleSortIdentifierStartDate, ascending: false)]) { _, samples, error in
                if let error { continuation.resume(throwing: error); return }
                guard let samples, samples.count < 512 else {
                    continuation.resume(throwing: SleepRollup.Incomplete.tooMany)
                    return
                }
                let asleep = samples.compactMap { item -> Range<Date>? in
                    guard let category = item as? HKCategorySample, item.startDate < item.endDate else { return nil }
                    switch HKCategoryValueSleepAnalysis(rawValue: category.value) {
                    case .asleepUnspecified, .asleepCore, .asleepDeep, .asleepREM:
                        return item.startDate..<item.endDate
                    default: return nil
                    }
                }
                let summary = SleepRollup.calculate(asleep, window: start..<now)
                guard let end = summary.latestEnd else { continuation.resume(returning: []); return }
                let minutes = Int(summary.duration / 60)
                let label = minutes == 0 ? "أقل من دقيقة" : "\(minutes / 60) س \(minutes % 60) د"
                continuation.resume(returning: [HealthReading(date: end, value: label)])
            }
            store.execute(query)
        }
    }

    private func loadRows(_ metric: HealthMetric, type: HKSampleType, bounds: NSPredicate, limit: Int) async throws -> [HealthReading] {
        try await withCheckedThrowingContinuation { continuation in
            let query = HKSampleQuery(sampleType: type, predicate: bounds, limit: limit,
                sortDescriptors: [.init(key: HKSampleSortIdentifierStartDate, ascending: false)]) { _, samples, error in
                if let error { continuation.resume(throwing: error); return }
                continuation.resume(returning: (samples ?? []).map { sample in
                    HealthReading(date: sample.startDate, value: Self.value(sample, metric: metric))
                })
            }
            store.execute(query)
        }
    }

    nonisolated private static func value(_ sample: HKSample, metric: HealthMetric) -> String {
        if let quantity = sample as? HKQuantitySample, let unit = metric.unit {
            let hk = unit == "mL/kg*min" ? HKUnit.literUnit(with: .milli).unitDivided(by: HKUnit.gramUnit(with: .kilo).unitMultiplied(by: .minute())) : unit == "dBASPL" ? .decibelAWeightedSoundPressureLevel() : HKUnit(from: unit)
            guard quantity.quantity.is(compatibleWith: hk) else { return "الوحدة غير متاحة" }
            let n = quantity.quantity.doubleValue(for: hk) * (unit == "%" ? 100 : 1)
            guard n.isFinite else { return "قيمة غير متاحة" }
            let labels = ["count": "", "%": "%", "degC": "°م", "kcal": "سعرة", "min": "د", "count/min": "في الدقيقة"]
            return "\(n.formatted(.number.precision(.fractionLength(0...2)))) \(labels[unit] ?? unit)"
        }
        if let workout = sample as? HKWorkout {
            return "تمرين · \((workout.duration / 60).formatted(.number.precision(.fractionLength(0...1)))) د"
        }
        guard let category = sample as? HKCategorySample else { return "سجل من صحتي" }
        if metric.id == "MenstrualFlow" {
            switch HKCategoryValueMenstrualFlow(rawValue: category.value) {
            case .light: return "خفيف"
            case .medium: return "متوسط"
            case .heavy: return "غزير"
            case .some(.none): return "لا تدفق مسجّل"
            default: return "تدفق غير محدد"
            }
        }
        if metric.id == "SleepAnalysis" {
            let stage: String
            switch HKCategoryValueSleepAnalysis(rawValue: category.value) {
            case .awake: stage = "استيقاظ"
            case .inBed: stage = "في السرير"
            case .asleepCore: stage = "نوم أساسي"
            case .asleepDeep: stage = "نوم عميق"
            case .asleepREM: stage = "نوم حركة العين السريعة"
            default: stage = "نوم غير مفصّل"
            }
            return "\(stage) · \(Int(max(0, sample.endDate.timeIntervalSince(sample.startDate) / 60))) د"
        }
        return "سجل من صحتي"
    }
}

struct HealthDataView: View {
    var body: some View {
        List {
            Section {
                Text("اختاري فئة، واسمحي فقط للبيانات اللي تبينها. القراءة على الآيفون وما نرفع بياناتك أو نعدّلها في «صحتي».")
                Text("مو كل شيء في «صحتي» متاح للتطبيقات. النسخة هذي ما تستورد السجلات الطبية أو الأدوية أو مسارات المواقع.")
                    .foregroundStyle(.secondary)
            }
            Section("الفئات") {
                ForEach(HealthGroup.all) { group in
                    NavigationLink(group.id) { HealthGroupView(group: group) }
                }
            }
        }
        .navigationTitle("بيانات صحتي")
    }
}

private struct CycleLog: Identifiable {
    let date: Date
    let kind: String
    let detail: String
    var id: String { "\(date.timeIntervalSince1970)-\(kind)-\(detail)" }
}

@MainActor
private final class CycleCalendarModel: ObservableObject {
    @Published var logs: [CycleLog] = []
    @Published var isLoading = false
    @Published var hasLoaded = false
    @Published var failed = false
    private let store = HKHealthStore()
    private var requestID = UUID()

    func load(month: Date, requestAccess: Bool) async {
        guard !isLoading else { return }
        guard HKHealthStore.isHealthDataAvailable() else { failed = true; return }
        guard HKObjectType.categoryType(forIdentifier: .menstrualFlow) != nil else { failed = true; return }
        let ids: [(HKCategoryTypeIdentifier, String)] = [
            (.menstrualFlow, "التدفق"), (.intermenstrualBleeding, "تبقيع"),
            (.abdominalCramps, "تقلصات البطن"), (.bloating, "انتفاخ"),
            (.breastPain, "ألم الثدي"), (.headache, "صداع"), (.fatigue, "تعب"),
            (.acne, "حب الشباب"), (.moodChanges, "تغيّر المزاج")
        ]
        let types = ids.compactMap { pair -> (HKCategoryType, String)? in
            guard let t = HKObjectType.categoryType(forIdentifier: pair.0) else { return nil }
            return (t, pair.1)
        }
        let ticket = UUID(); requestID = ticket
        logs = []; failed = false; isLoading = true; hasLoaded = false
        do {
            if requestAccess { try await store.requestAuthorization(toShare: [], read: Set(types.map { $0.0 })) }
            let calendar = Calendar.current
            let interval = calendar.dateInterval(of: .month, for: month)!
            let start = calendar.date(byAdding: .month, value: -5, to: interval.start) ?? interval.start
            let predicate = HKQuery.predicateForSamples(withStart: start, end: Date())
            var results: [CycleLog] = []
            for (type, name) in types {
                guard ticket == requestID else { return }
                let samples: [HKSample] = try await withCheckedThrowingContinuation { continuation in
                    let query = HKSampleQuery(sampleType: type, predicate: predicate, limit: 1000,
                        sortDescriptors: [.init(key: HKSampleSortIdentifierStartDate, ascending: true)]) { _, items, error in
                        if let error { continuation.resume(throwing: error) }
                        else { continuation.resume(returning: items ?? []) }
                    }
                    store.execute(query)
                }
                results += samples.compactMap { sample in
                    guard let category = sample as? HKCategorySample else { return nil }
                    let detail: String
                    if type.identifier == HKCategoryTypeIdentifier.menstrualFlow.rawValue {
                        switch HKCategoryValueMenstrualFlow(rawValue: category.value) {
                        case .light: detail = "خفيف"
                        case .medium: detail = "متوسط"
                        case .heavy: detail = "غزير"
                        case .some(.none): detail = "لا تدفق مسجّل"
                        default: detail = "تدفق غير محدد"
                        }
                    } else { detail = "مسجّل" }
                    return CycleLog(date: sample.startDate, kind: name, detail: detail)
                }
            }
            guard ticket == requestID else { return }
            logs = results.sorted { $0.date < $1.date }; hasLoaded = true; isLoading = false
        } catch {
            guard ticket == requestID else { return }
            failed = true; isLoading = false
        }
    }
    func clear() { requestID = UUID(); logs = []; hasLoaded = false; isLoading = false }
}

private struct CycleCalendarView: View {
    @StateObject private var model = CycleCalendarModel()
    @State private var month = Calendar.current.dateInterval(of: .month, for: Date())?.start ?? Date()
    @State private var selectedDay = Calendar.current.startOfDay(for: Date())
    @Environment(\.scenePhase) private var scenePhase
    private var calendar: Calendar { Calendar.current }
    private var monthDays: [Date?] {
        guard let interval = calendar.dateInterval(of: .month, for: month),
              let count = calendar.range(of: .day, in: .month, for: month)?.count else { return [] }
        let weekday = calendar.component(.weekday, from: interval.start)
        let offset = (weekday - calendar.firstWeekday + 7) % 7
        return Array(repeating: nil, count: offset) + (1...count).compactMap {
            calendar.date(byAdding: .day, value: $0 - 1, to: interval.start)
        }.map(Optional.some)
    }
    private var selectedLogs: [CycleLog] { model.logs.filter { calendar.isDate($0.date, inSameDayAs: selectedDay) } }

    var body: some View {
        List {
            Section {
                HStack {
                    Button { changeMonth(-1) } label: { Image(systemName: "chevron.right") }.accessibilityLabel("الشهر السابق")
                    Spacer(); Text(month.formatted(.dateTime.month(.wide).year())).font(.headline); Spacer()
                    Button { changeMonth(1) } label: { Image(systemName: "chevron.left") }.accessibilityLabel("الشهر التالي")
                }.buttonStyle(.plain)
                LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: 7), spacing: 8) {
                    ForEach(Array(calendar.veryShortStandaloneWeekdaySymbols.enumerated()), id: \.offset) { _, day in
                        Text(day).font(.caption).foregroundStyle(.secondary).frame(maxWidth: .infinity)
                    }
                    ForEach(Array(monthDays.enumerated()), id: \.offset) { _, date in
                        if let date {
                            let count = model.logs.filter { calendar.isDate($0.date, inSameDayAs: date) }.count
                            Button { selectedDay = calendar.startOfDay(for: date) } label: {
                                VStack(spacing: 2) {
                                    Text(date.formatted(.dateTime.day())).frame(maxWidth: .infinity, minHeight: 34)
                                    Circle().fill(count > 0 ? Color.teal : .clear).frame(width: 5, height: 5)
                                }
                                .background(calendar.isDate(date, inSameDayAs: selectedDay) ? Color.teal.opacity(0.16) : .clear,
                                            in: RoundedRectangle(cornerRadius: 8))
                            }.buttonStyle(.plain).accessibilityLabel("\(date.formatted(date: .complete, time: .omitted))، \(count > 0 ? "سجلات: \(count)" : "لا سجل ظاهر")")
                        } else { Color.clear.frame(height: 42) }
                    }
                }.environment(\.layoutDirection, .rightToLeft)
                Button("قراءة سجلات الدورة") { Task { await model.load(month: month, requestAccess: true) } }
                    .disabled(model.isLoading)
                if model.isLoading { ProgressView("جارٍ قراءة السجلات") }
                Text("الأيام المنقطة فيها سجل. اليوم بلا نقطة يعني أنه ما ظهر سجل، وقد يكون الإذن غير مفعّل. لا يعرض التقويم توقعات أو تشخيصًا.")
                    .font(.footnote).foregroundStyle(.secondary)
            }
            Section("تفاصيل \(selectedDay.formatted(date: .complete, time: .omitted))") {
                if !model.hasLoaded { Text("اقرئي السجلات لعرض تفاصيل اليوم.").foregroundStyle(.secondary) }
                else if selectedLogs.isEmpty { Text("ما ظهر سجل لهذا اليوم.").foregroundStyle(.secondary) }
                else { ForEach(selectedLogs) { log in
                    LabeledContent(log.kind, value: "\(log.detail) · \(log.date.formatted(date: .omitted, time: .shortened))")
                } }
            }
            if model.failed { Text("تعذّرت القراءة. تحققي من «صحتي» وحاولي مرة ثانية.").foregroundStyle(.secondary) }
        }
        .navigationTitle("تقويم الدورة")
        .onChange(of: scenePhase) { if $0 == .background { model.clear() } }
        .onDisappear { model.clear() }
    }
    private func changeMonth(_ amount: Int) {
        guard let next = calendar.date(byAdding: .month, value: amount, to: month) else { return }
        month = next
    }
}

private struct HealthGroupView: View {
    let group: HealthGroup
    @StateObject var reader = HealthReader()
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        List {
            Section {
                if HKHealthStore.isHealthDataAvailable() {
                    Button("اختيار إذن القراءة") { Task { await reader.load(group, request: true) } }
                        .disabled(reader.busy)
                    Button("تحديث القراءة") { Task { await reader.load(group, request: false) } }
                        .disabled(reader.busy)
                    if reader.busy { ProgressView("جارٍ القراءة") }
                    if reader.authorizationError { Text("تعذّر طلب الإذن. راجعي إعدادات «صحتي».") }
                } else {
                    Text("قراءة صحتي غير متاحة على هذا الجهاز.")
                }
                Text("آخر ١٥ سجلًا لكل نوع. \(group.id == "الدورة الشهرية والأعراض" ? "خلال آخر ١٨٠ يومًا" : "خلال آخر ٣٠ يومًا"). القراءات هنا سجلات منفصلة، مو مجاميع يومية.")
                    .foregroundStyle(.secondary)
            }
            ForEach(group.metrics) { metric in
                Section(metric.name) {
                    if metric.type == nil { Text("النوع غير متاح على هذا الإصدار.").foregroundStyle(.secondary) }
                    else if reader.failed.contains(metric.id) { Text("تعذرت القراءة.") }
                    else if let rows = reader.readings[metric.id], !rows.isEmpty {
                        ForEach(rows) { row in
                            LabeledContent(row.date.formatted(date: .abbreviated, time: .shortened), value: row.value)
                        }
                    } else if reader.ran { Text("ما ظهرت سجلات. قد تكون غير متوفرة أو إذن قراءتها غير مفعّل.") }
                    else { Text("لم يُقرأ النوع بعد.").foregroundStyle(.secondary) }
                }
            }
            if reader.ran { Button("إخفاء القراءات", role: .destructive) { reader.clear() } }
        }
        .navigationTitle(group.id)
        .onDisappear { reader.clear() }
        .onChange(of: scenePhase) { state in if state == .background { reader.clear() } }
    }
}


    

struct TodayHealthSummary: View {
    let refreshSteps: () async -> Void
    @StateObject private var reader = HealthReader()
    @Environment(\.scenePhase) private var phase
    @State private var showCycle = false

    private let highlights: [[String]] = [
        ["MenstrualFlow"], ["ActiveEnergyBurned", "AppleExerciseTime", "Workout"], ["SleepAnalysis"],
        ["HeartRate", "RestingHeartRate", "RespiratoryRate"], ["BodyMass"],
        ["DietaryWater", "DietaryEnergyConsumed"], ["HeadphoneAudioExposure", "MindfulSession"]
    ]

    private func refresh() async {
        let ids = Set(highlights.dropFirst().flatMap { $0 } + (showCycle ? highlights[0] : []))
        let metrics = HealthGroup.all.flatMap(\.metrics).filter { ids.contains($0.id) }
        await reader.load(.init(id: showCycle ? "الدورة الشهرية والأعراض" : "ملخص صحتي", metrics: metrics),
                          request: false, latestOnly: true)
        await refreshSteps()
    }

    var body: some View {
        Section("ملخص صحتي") {
            Button("تحديث كل القراءات") { Task { await refresh() } }
                .disabled(reader.busy || !HKHealthStore.isHealthDataAvailable())
            if reader.busy { ProgressView("جارٍ التحديث") }
            Text("النوم إجمالي آخر ٢٤ ساعة. الماء والطاقة ودقائق التمرين تبدأ من منتصف الليل. باقي البطاقات تعرض أحدث سجل وتاريخه.")
                .foregroundStyle(.secondary)
            Toggle("إظهار سجل الدورة في الملخص", isOn: $showCycle)
                .disabled(reader.busy)
                .onChange(of: showCycle) { value in
                    if value { Task { await refresh() } }
                }
        }
        ForEach([1, 2, 3, 5, 4, 6, 0], id: \.self) { index in
            let group = HealthGroup.all[index]
            Section(group.id) {
                if index == 0 && !showCycle {
                    Text("سجل الدورة مخفي في الملخص للخصوصية.").foregroundStyle(.secondary)
                } else {
                    ForEach(group.metrics.filter { highlights[index].contains($0.id) }) { metric in
                        VStack(alignment: .leading, spacing: 3) {
                            Text(metric.id == "SleepAnalysis" ? "إجمالي النوم · آخر ٢٤ ساعة" : (DailyHealthTotal.metrics[metric.id]?.title ?? metric.name)).font(.headline)
                            if let row = reader.readings[metric.id]?.first {
                                Text(row.value)
                                Text((metric.id == "SleepAnalysis" ? "آخر نهاية مسجّلة: " : DailyHealthTotal.metrics[metric.id] != nil ? "تحدّث حتى: " : "") + row.date.formatted(date: .abbreviated, time: .shortened))
                                    .font(.caption).foregroundStyle(.secondary)
                            } else if reader.failed.contains(metric.id) {
                                Text("تعذّرت القراءة.")
                            } else if reader.ran {
                                Text(DailyHealthTotal.metrics[metric.id] == nil ? "ما ظهر سجل حديث." : "لا تظهر بيانات لليوم.").foregroundStyle(.secondary)
                            } else if !reader.busy {
                                Text("بانتظار التحديث.").foregroundStyle(.secondary)
                            }
                        }
                    }
                }
                NavigationLink("عرض التفاصيل والأذونات") { HealthGroupView(group: group) }
                    .accessibilityLabel("عرض تفاصيل وأذونات \(group.id)")
            }
        }
        .onChange(of: phase) { state in
            if state == .background {
                showCycle = false
                reader.clear()
            }
        }
    }
}

enum SleepRollup {
    enum Incomplete: Error { case tooMany }
    static func calculate(_ intervals: [Range<Date>], window: Range<Date>) -> (duration: TimeInterval, latestEnd: Date?) {
        let clipped = intervals.compactMap { span -> Range<Date>? in
            let start = max(span.lowerBound, window.lowerBound)
            let end = min(span.upperBound, window.upperBound)
            return start < end ? start..<end : nil
        }.sorted { $0.lowerBound < $1.lowerBound }
        var total: TimeInterval = 0
        var active: Range<Date>?
        for span in clipped {
            if let prior = active {
                if span.lowerBound <= prior.upperBound {
                    active = prior.lowerBound..<max(prior.upperBound, span.upperBound)
                } else {
                    total += prior.upperBound.timeIntervalSince(prior.lowerBound)
                    active = span
                }
            } else {
                active = span
            }
        }
        if let active { total += active.upperBound.timeIntervalSince(active.lowerBound) }
        return (total, active?.upperBound)
    }
}

private struct DailyHealthTotal {
    let title: String
    let unit: HKUnit
    let suffix: String

    static let metrics: [String: Self] = [
        "DietaryWater": .init(title: "ماء اليوم", unit: .literUnit(with: .milli), suffix: "مل"),
        "DietaryEnergyConsumed": .init(title: "السعرات الغذائية المسجّلة اليوم", unit: .kilocalorie(), suffix: "سعرة"),
        "ActiveEnergyBurned": .init(title: "السعرات النشطة اليوم", unit: .kilocalorie(), suffix: "سعرة"),
        "AppleExerciseTime": .init(title: "دقائق التمرين اليوم", unit: .minute(), suffix: "د")
    ]
}
