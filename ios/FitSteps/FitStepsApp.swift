import SwiftUI
import HealthKit
import UIKit
import Vision

@main
struct FitStepsApp: App {
    var body: some Scene {
        WindowGroup { FitRootView().environment(\.layoutDirection, .rightToLeft) }
    }
}

private enum FitTab: Hashable { case today, training, food, progress }

private enum FitPalette {
    static let page = adaptive(light: 0xF2F7FE, dark: 0x0E121C)
    static let surface = adaptive(light: 0xFFFFFF, dark: 0x181C26)
    static let ink = adaptive(light: 0x0E121C, dark: 0xFFFFFF)
    static let secondary = adaptive(light: 0x2B3358, dark: 0xD1D2D5)
    static let muted = adaptive(light: 0x50545C, dark: 0xA2A4A9)
    static let brand = adaptive(light: 0x6172B5, dark: 0x7587CF)
    static let pale = adaptive(light: 0xE8F2FF, dark: 0x222E49)
    static let stroke = adaptive(light: 0xD9E6F7, dark: 0x363E56)
    static let blue = adaptive(light: 0x9BC4EE, dark: 0xBEDAF7)
    static let success = adaptive(light: 0x207F4D, dark: 0x78E8AF)
    static let hero = LinearGradient(colors: [Color(hex: 0x303E77), brand, Color(hex: 0x7F95CB)], startPoint: .leading, endPoint: .trailing)
}

private func adaptive(light: UInt32, dark: UInt32) -> Color {
    Color(uiColor: UIColor { traits in UIColor(hex: traits.userInterfaceStyle == .dark ? dark : light) })
}

private extension UIColor {
    convenience init(hex: UInt32) {
        self.init(red: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255,
                  blue: CGFloat(hex & 0xFF) / 255, alpha: 1)
    }
}

private extension Color {
    init(hex: UInt32) { self.init(uiColor: UIColor(hex: hex)) }
}

private struct FitBrandMark: View {
    var body: some View {
        ZStack {
            RoundedRectangle(cornerRadius: 16).fill(.white.opacity(0.16))
                .overlay(RoundedRectangle(cornerRadius: 16).stroke(.white.opacity(0.28), lineWidth: 1))
            Text("W").font(.system(size: 27, weight: .black, design: .serif)).foregroundStyle(.white)
            Image(systemName: "sparkle").font(.system(size: 12, weight: .bold)).foregroundStyle(FitPalette.blue).offset(x: 13, y: 13)
        }.frame(width: 48, height: 48).accessibilityHidden(true)
    }
}

private struct FitRootView: View {
    @State private var selection: FitTab = .today
    @StateObject private var workout = WorkoutSessionModel()
    var body: some View {
        TabView(selection: $selection) {
            StepsView(openTraining: { selection = .training }).environmentObject(workout).tabItem { Label("اليوم", systemImage: "sun.max") }.tag(FitTab.today)
            WorkoutTab().environmentObject(workout)
                .tabItem { Label("تماريني", systemImage: "figure.strengthtraining.traditional") }.tag(FitTab.training)
            FoodTab()
                .tabItem { Label("أكلي", systemImage: "fork.knife") }.tag(FitTab.food)
            ProgressTab().environmentObject(workout).tabItem { Label("تقدّمي", systemImage: "chart.xyaxis.line") }.tag(FitTab.progress)
        }
        .tint(FitPalette.brand)
        .toolbarBackground(FitPalette.surface, for: .tabBar)
        .toolbarBackground(.visible, for: .tabBar)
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
    @StateObject private var week = WeeklyProgressModel()
    @EnvironmentObject private var workout: WorkoutSessionModel
    var body: some View {
        NavigationStack {
            List {
                Section("مراجعة الأسبوع") {
                    Text("هذه قراءات من «صحتي» يومًا بيوم. الأيام بلا عينة تبقى بلا بيانات، والمجاميع يحددها مصدرها.")
                        .font(.footnote).foregroundStyle(.secondary)
                    WeeklyBars(title: "الخطوات", unit: "خطوة", points: week.steps,
                               refreshedAt: week.stepsAt, failed: week.failed.contains("steps"),
                               read: { Task { await week.readQuantity("StepCount", key: "steps", request: true) } },
                               refresh: { Task { await week.readQuantity("StepCount", key: "steps", request: false) } })
                    WeeklyBars(title: "النشاط", unit: "د تمرين", points: week.activity,
                               refreshedAt: week.activityAt, failed: week.failed.contains("activity"),
                               read: { Task { await week.readQuantity("AppleExerciseTime", key: "activity", request: true) } },
                               refresh: { Task { await week.readQuantity("AppleExerciseTime", key: "activity", request: false) } })
                    WeeklyBars(title: "النوم · مجموع كل يوم محلي", unit: "ساعة", points: week.sleep,
                               refreshedAt: week.sleepAt, failed: week.failed.contains("sleep"),
                               read: { Task { await week.readSleep(request: true) } },
                               refresh: { Task { await week.readSleep(request: false) } })
                }
                Section("نشاط فيت") {
                    LabeledContent("الحصص المحفوظة على هذا الجهاز", value: workout.savedCount.formatted(.number.locale(Locale(identifier: "ar-SA"))))
                    Text("الأرقام هنا وصف للسجلات فقط، مو تقييمًا أو نصيحة طبية.").font(.footnote).foregroundStyle(.secondary)
                }
                NavigationLink { HealthDataView() } label: {
                    Label("الأجهزة وبيانات صحتي", systemImage: "heart.text.square")
                }
            }
            .navigationTitle("تقدّمي")
            .listStyle(.insetGrouped).scrollContentBackground(.hidden).background(FitPalette.page)
        }
    }
}

private struct WeeklyPoint: Identifiable {
    let day: Date
    let value: Double?
    var id: Date { day }
}

@MainActor
private final class WeeklyProgressModel: ObservableObject {
    @Published var steps: [WeeklyPoint]?
    @Published var activity: [WeeklyPoint]?
    @Published var sleep: [WeeklyPoint]?
    @Published var stepsAt: Date?
    @Published var activityAt: Date?
    @Published var sleepAt: Date?
    @Published var failed: Set<String> = []
    @Published var busy = false
    private let store = HKHealthStore()

    func readQuantity(_ identifier: String, key: String, request: Bool) async {
        guard !busy, HKHealthStore.isHealthDataAvailable(),
              let type = HKObjectType.quantityType(forIdentifier: HKQuantityTypeIdentifier(rawValue: "HKQuantityTypeIdentifier" + identifier)) else { return }
        busy = true; failed.remove(key)
        do {
            if request { try await store.requestAuthorization(toShare: [], read: [type]) }
            let now = Date(), calendar = Calendar.current
            let today = calendar.startOfDay(for: now)
            let first = calendar.date(byAdding: .day, value: -6, to: today) ?? today
            let predicate = HKQuery.predicateForSamples(withStart: first, end: now)
            let unit: HKUnit = identifier == "StepCount" ? .count() : .minute()
            let descriptor = HKStatisticsCollectionQueryDescriptor(
                predicate: HKSamplePredicate.quantitySample(type: type, predicate: predicate),
                options: .cumulativeSum, anchorDate: first, intervalComponents: DateComponents(day: 1))
            let series = try await descriptor.result(for: store)
            let result = (0..<7).compactMap { offset -> WeeklyPoint? in
                guard let date = calendar.date(byAdding: .day, value: offset, to: first) else { return nil }
                return WeeklyPoint(day: date, value: series.statistics(for: date)?.sumQuantity()?.doubleValue(for: unit))
            }
            if key == "steps" { steps = result; stepsAt = Date() } else { activity = result; activityAt = Date() }
        } catch { failed.insert(key) }
        busy = false
    }

    func readSleep(request: Bool) async {
        guard !busy, HKHealthStore.isHealthDataAvailable(),
              let type = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) else { return }
        busy = true; failed.remove("sleep")
        do {
            if request { try await store.requestAuthorization(toShare: [], read: [type]) }
            let now = Date(), calendar = Calendar.current
            let today = calendar.startOfDay(for: now)
            let first = calendar.date(byAdding: .day, value: -6, to: today) ?? today
            let predicate = HKQuery.predicateForSamples(withStart: first, end: now)
            let samples: [HKSample] = try await withCheckedThrowingContinuation { continuation in
                let query = HKSampleQuery(sampleType: type, predicate: predicate, limit: 2000,
                    sortDescriptors: [.init(key: HKSampleSortIdentifierStartDate, ascending: true)]) { _, items, error in
                    if let error { continuation.resume(throwing: error) }
                    else if let items, items.count >= 2000 { continuation.resume(throwing: SleepRollup.Incomplete.tooMany) }
                    else { continuation.resume(returning: items ?? []) }
                }
                store.execute(query)
            }
            let asleep = samples.compactMap { sample -> Range<Date>? in
                guard let c = sample as? HKCategorySample, sample.startDate < sample.endDate else { return nil }
                switch HKCategoryValueSleepAnalysis(rawValue: c.value) {
                case .asleepUnspecified, .asleepCore, .asleepDeep, .asleepREM: return sample.startDate..<sample.endDate
                default: return nil
                }
            }
            var daily: [WeeklyPoint] = []
            for offset in 0..<7 {
                guard let day = calendar.date(byAdding: .day, value: offset, to: first),
                      let end = calendar.date(byAdding: .day, value: 1, to: day) else { continue }
                let window = day..<min(end, now)
                let value = window.lowerBound < window.upperBound ? SleepRollup.calculate(asleep, window: window) : (0, nil)
                let hasAsleep = asleep.contains { $0.lowerBound < window.upperBound && $0.upperBound > window.lowerBound }
                daily.append(WeeklyPoint(day: day, value: hasAsleep ? value.0 / 3600 : nil))
            }
            sleep = daily
            sleepAt = Date()
        } catch { failed.insert("sleep") }
        busy = false
    }
}

private struct WeeklyBars: View {
    let title: String
    let unit: String
    let points: [WeeklyPoint]?
    let refreshedAt: Date?
    let failed: Bool
    let read: () -> Void
    let refresh: () -> Void
    private var maxValue: Double { max(points?.compactMap(\.value).max() ?? 0, 1) }
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title).font(.headline)
            if let points {
                GeometryReader { proxy in
                    HStack(alignment: .bottom, spacing: 5) {
                        ForEach(points) { point in
                            VStack(spacing: 3) {
                                Text(point.value.map { $0.formatted(.number.precision(.fractionLength(0...1))) } ?? "—").font(.caption2)
                                RoundedRectangle(cornerRadius: 4)
                                    .fill(point.value == nil ? FitPalette.stroke.opacity(0.65) : FitPalette.brand)
                                    .frame(height: max(3, 58 * CGFloat((point.value ?? 0) / maxValue)))
                                Text(point.day.formatted(.dateTime.weekday(.narrow))).font(.caption2)
                            }.frame(maxWidth: .infinity)
                        }
                    }.frame(width: proxy.size.width, height: proxy.size.height, alignment: .bottom)
                }
                .frame(height: 92)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("رسم أسبوعي لـ\(title)، الوحدة \(unit). " + points.map {
                    "\($0.day.formatted(date: .abbreviated, time: .omitted)): " + ($0.value.map { "\($0.formatted(.number.precision(.fractionLength(0...1)))) \(unit)" } ?? "لا بيانات")
                }.joined(separator: "؛ "))
            } else { Text(failed ? "تعذرت القراءة." : "لم تُقرأ هذي الفئة بعد.").font(.footnote).foregroundStyle(.secondary) }
            if let refreshedAt { Text("آخر تحديث: \(refreshedAt.formatted(date: .omitted, time: .shortened)) · \(unit)").font(.caption).foregroundStyle(.secondary) }
            if failed { Text("لا نستطيع تمييز رفض الإذن عن عدم وجود عينات.").font(.caption).foregroundStyle(.secondary) }
            if points == nil { Button("اختيار الإذن وقراءة \(title)", action: read) }
            else { Button("تحديث \(title)", action: refresh) }
        }
        .padding(.vertical, 4)
    }
}

private struct RoutineMove: Identifiable, Hashable {
    let id: String
    let name: String
    let english: String
    let tool: String
}

private struct RoutineDay: Identifiable {
    let id: Int
    let title: String
    let focus: String
    let moves: [RoutineMove]
    let deferred: [String]
    static let all: [Self] = [
        .init(id: 0, title: "Lower A", focus: "المؤخرة والفخذ الخلفي · اختاري حركة أو حركتين حسب الاعتماد", moves: [
            .init(id: "glute", name: "عصر عضلات المؤخرة جالسة", english: "Seated glute squeeze", tool: "كرسي ثابت"),
            .init(id: "curl", name: "ثني الركبة جالسة دون مقاومة", english: "Seated hamstring curl (unresisted)", tool: "كرسي ثابت"),
            .init(id: "hip", name: "مد الورك واقفة دون حمل مع دعم", english: "Supported standing hip extension, no load", tool: "دعم ثابت حسب التوجيه"),
            .init(id: "heel", name: "ثبات الكعب جالسة", english: "Seated heel-dig isometric", tool: "كرسي ثابت")
        ], deferred: ["جسر الورك", "دفع الورك"]),
        .init(id: 1, title: "Upper A", focus: "الصدر والدفع · راجعي الرقبة والكتف والرسغ", moves: [
            .init(id: "scapula", name: "تثبيت لوح الكتف جالسة", english: "Seated scapula setting", tool: "كرسي ثابت"),
            .init(id: "reach", name: "مد الذراع أمامًا دون حمل", english: "Unloaded forward arm reach", tool: "بدون أدوات"),
            .init(id: "elbowExtend", name: "مد المرفق دون حمل", english: "Unweighted elbow extension", tool: "بدون أدوات")
        ], deferred: ["ضغط الصدر", "ضغط الساعدين دون إشراف"]),
        .init(id: 2, title: "Lower B", focus: "الفخذ الأمامي والحركة الوظيفية · لا تختبري الدرج أو التوازن ذاتيًا", moves: [
            .init(id: "chair", name: "النهوض من كرسي مرتفع", english: "High-chair sit-to-stand", tool: "الكرسي المرتفع المعتمد"),
            .init(id: "knee", name: "مد الركبة جالسة دون حمل", english: "Seated knee extension, unresisted", tool: "كرسي ثابت"),
            .init(id: "pillow", name: "ضغط وسادة خفيف بين الركبتين جالسة", english: "Seated pillow adduction isometric", tool: "وسادة وكرسي")
        ], deferred: ["رفع الركبة جالسة", "اختبار الدرج والتوازن"]),
        .init(id: 3, title: "Upper B", focus: "الظهر ولوح الكتف · السحب ينتظر تقييم القبضة والرسغ والرقبة والكتف", moves: [
            .init(id: "scapula", name: "تثبيت لوح الكتف جالسة", english: "Seated scapula setting", tool: "كرسي ثابت"),
            .init(id: "elbowFlex", name: "ثني المرفق دون حمل", english: "Unweighted elbow flexion", tool: "بدون أدوات"),
            .init(id: "reach", name: "مد الذراع أمامًا دون حمل", english: "Unloaded forward arm reach", tool: "بدون أدوات"),
            .init(id: "elbowExtend", name: "مد المرفق دون حمل", english: "Unweighted elbow extension", tool: "بدون أدوات")
        ], deferred: ["الصف والسحب بالمقاومة"]),
        .init(id: 4, title: "Lower C", focus: "القدم والكاحل · الجزء الرئيسي بعد الإذن", moves: [
            .init(id: "ankle", name: "تحريك الكاحل لأعلى وأسفل جالسة", english: "Seated ankle pumps", tool: "كرسي ثابت"),
            .init(id: "toes", name: "رفع أصابع القدم جالسة", english: "Seated toe raise / dorsiflexion", tool: "كرسي ثابت"),
            .init(id: "foot", name: "وعي القدم وتوزيع الضغط جالسة", english: "Seated foot awareness / tripod", tool: "كرسي ثابت")
        ], deferred: ["فتح الركبة الجانبي حتى فحص الورك والانتقال للأرض", "تحميل السمانة المباشر"]),
        .init(id: 5, title: "Upper C", focus: "الكتف والجذع · الجزء الرئيسي بعد مراجعة الرقبة والكتف", moves: [
            .init(id: "seated", name: "جلوس منتصب مدعوم مع تنفس طبيعي", english: "Supported seated upright hold", tool: "كرسي بدعم"),
            .init(id: "elbowExtend", name: "مد المرفق دون حمل", english: "Unweighted elbow extension", tool: "بدون أدوات"),
            .init(id: "scapula", name: "تثبيت لوح الكتف جالسة", english: "Seated scapula setting", tool: "كرسي ثابت")
        ], deferred: ["ضغط الكتف", "بلانك وارتكاز الكفين", "رفع الذراع بزاوية مائلة"])
    ]
}

private struct LocalWorkoutSession: Codable {
    enum Status: String, Codable { case active, paused, saved }
    var id = UUID()
    var day: Int
    var startedAt = Date()
    var status: Status = .active
    var completedMoveIDs: Set<String> = []
    var elapsed: TimeInterval = 0
    var runningSince: Date? = Date()
    var warmupDone = false
    var cooldownDone = false
}

@MainActor
private final class WorkoutSessionModel: ObservableObject {
    @Published private(set) var session: LocalWorkoutSession?
    @Published private(set) var savedCount = 0
    private let sessionKey = "fit.workout.session.v1"
    private let historyKey = "fit.workout.history.v1"
    init() {
        if let data = UserDefaults.standard.data(forKey: sessionKey),
           let value = try? JSONDecoder().decode(LocalWorkoutSession.self, from: data), value.status != .saved {
            session = value
        }
        savedCount = (try? JSONDecoder().decode([String].self, from: UserDefaults.standard.data(forKey: historyKey) ?? Data()))?.count ?? 0
    }
    func begin(day: Int) {
        guard session == nil else { return }
        session = LocalWorkoutSession(day: day); persist()
    }
    func togglePause() {
        guard var value = session, value.status != .saved else { return }
        if value.status == .active {
            value.elapsed += Date().timeIntervalSince(value.runningSince ?? Date())
            value.runningSince = nil; value.status = .paused
        } else { value.runningSince = Date(); value.status = .active }
        session = value; persist()
    }
    func markMove(_ id: String) {
        guard var value = session, value.status == .active else { return }
        if value.completedMoveIDs.contains(id) { value.completedMoveIDs.remove(id) }
        else { value.completedMoveIDs.insert(id) }
        session = value; persist()
    }
    func markWarmup() { guard var v = session, v.status == .active else { return }; v.warmupDone = true; session = v; persist() }
    func markCooldown() { guard var v = session, v.status == .active else { return }; v.cooldownDone = true; session = v; persist() }
    func saveOnce() {
        guard var value = session, value.status != .saved else { return }
        if value.status == .active { value.elapsed += Date().timeIntervalSince(value.runningSince ?? Date()) }
        value.runningSince = nil; value.status = .saved; session = value
        var history = (try? JSONDecoder().decode([String].self, from: UserDefaults.standard.data(forKey: historyKey) ?? Data())) ?? []
        if !history.contains(value.id.uuidString) { history.append(value.id.uuidString) }
        UserDefaults.standard.set(try? JSONEncoder().encode(history), forKey: historyKey)
        savedCount = history.count; persist()
    }
    func dismissSaved() { guard session?.status == .saved else { return }; session = nil; UserDefaults.standard.removeObject(forKey: sessionKey) }
    private func persist() { if let data = try? JSONEncoder().encode(session) { UserDefaults.standard.set(data, forKey: sessionKey) } }
}

private struct WorkoutTab: View {
    @EnvironmentObject private var model: WorkoutSessionModel
    @State private var selectedDay = Calendar.current.component(.weekday, from: Date()) - 1
    @State private var selectedMove: RoutineMove?
    private var day: RoutineDay { RoutineDay.all[min(max(selectedDay, 0), 5)] }
    private var currentDay: RoutineDay { RoutineDay.all[min(max(model.session?.day ?? selectedDay, 0), 5)] }
    var body: some View {
        NavigationStack {
            List {
                if let session = model.session {
                    Section("جلسة محفوظة محليًا") {
                        Text("\(RoutineDay.all[session.day].title) · \(session.status == .active ? "مستمرة" : session.status == .paused ? "متوقفة مؤقتًا" : "محفوظة")")
                        if session.status != .saved {
                            TimelineView(.periodic(from: .now, by: 1)) { context in
                                let seconds = session.elapsed + (session.status == .active ? context.date.timeIntervalSince(session.runningSince ?? context.date) : 0)
                                Text("المدة المسجلة: \(Int(seconds / 60).formatted(.number.locale(Locale(identifier: "ar-SA")))) د")
                            }
                            Button(session.status == .active ? "إيقاف مؤقت" : "استئناف") { model.togglePause() }
                            if session.status == .active { Button("حفظ الحصة مرة واحدة") { model.saveOnce() }.buttonStyle(.borderedProminent) }
                        } else {
                            Text("انحفظت الحصة مرة واحدة على هذا الجهاز.").foregroundStyle(.secondary)
                            Button("بدء حصة جديدة") { model.dismissSaved() }
                        }
                    }
                    if session.status != .saved { activeSession(session) }
                } else {
                    Section {
                        Text("اختاري يومًا من التقسيم المتاح في المصدر. لا نعرض عدد الجولات أو التكرارات هنا لأن وصف اليوم الكامل غير موجود في الملفات المتاحة.")
                            .font(.footnote).foregroundStyle(.secondary)
                        Picker("يوم التدريب", selection: $selectedDay) {
                            ForEach(RoutineDay.all) { Text($0.title).tag($0.id) }
                        }
                        Text(day.focus).font(.subheadline).foregroundStyle(.secondary)
                        Button("ابدئي تمرين اليوم") { model.begin(day: day.id) }.buttonStyle(.borderedProminent)
                    } header: { Text("حصة اليوم") }
                    Section("التمارين المتاحة في المصدر") {
                        ForEach(day.moves) { move in
                            Button { selectedMove = move } label: {
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(move.name).font(.body)
                                    Text(move.english).font(.caption).foregroundStyle(.secondary).environment(\.layoutDirection, .leftToRight)
                                    Text("الأدوات: \(move.tool)").font(.caption2).foregroundStyle(.secondary)
                                }
                            }.buttonStyle(.plain)
                        }
                        ForEach(day.deferred, id: \.self) { move in
                            Label("\(move) · مؤجل في المصدر", systemImage: "pause.circle").foregroundStyle(.secondary)
                        }
                    }
                }
                Section("مراحل الحصة") {
                    Label("إحماء مناسب للحصة", systemImage: "figure.walk")
                    Label("التمارين المتاحة", systemImage: "figure.strengthtraining.traditional")
                    Label("استطالة وتهدئة", systemImage: "wind")
                    Text("تفاصيل الإحماء والاستطالة غير موجودة في المصدر المرفق؛ تقدرين تتخطينها أو توقفين الحصة. ما نضيف حركات من عندنا.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                Section("سجل هذا الجهاز") { Text("الحصص المحفوظة: \(model.savedCount)").foregroundStyle(.secondary) }
            }
            .navigationTitle("تماريني")
            .listStyle(.insetGrouped).scrollContentBackground(.hidden).background(FitPalette.page)
            .sheet(item: $selectedMove) { move in
                NavigationStack {
                    List {
                        LabeledContent("الاسم", value: move.name)
                        LabeledContent("Exercise", value: move.english).environment(\.layoutDirection, .leftToRight)
                        LabeledContent("الأدوات", value: move.tool)
                        Text("الشرح والجولات والتكرارات والراحة والمقطع المطابق غير متوفرين لهذا التمرين في المصدر العام. ما أضفنا جرعة أو فيديو تخميني.")
                            .foregroundStyle(.secondary)
                        Button("رجوع للحصة") { selectedMove = nil }
                    }
                    .navigationTitle("تفاصيل التمرين")
                    .toolbar { ToolbarItem(placement: .topBarTrailing) { Button("تم") { selectedMove = nil } } }
                    .listStyle(.insetGrouped).scrollContentBackground(.hidden).background(FitPalette.page)
                }
                .presentationDetents([.medium, .large])
            }
        }
    }
    @ViewBuilder private func activeSession(_ session: LocalWorkoutSession) -> some View {
        Section("\(RoutineDay.all[session.day].title) · التمرين") {
            if !session.warmupDone { Button("تخطّي الإحماء غير الموثّق") { model.markWarmup() }.disabled(session.status != .active) }
            ForEach(currentDay.moves) { move in
                Button { model.markMove(move.id) } label: {
                    Label(move.name, systemImage: session.completedMoveIDs.contains(move.id) ? "checkmark.circle.fill" : "circle")
                }.disabled(session.status != .active)
            }
            ForEach(currentDay.deferred, id: \.self) { move in Text("\(move) · مؤجل").foregroundStyle(.secondary) }
            Button("تخطّي الاستطالة والتهدئة غير الموثّقة") { model.markCooldown() }.disabled(session.status != .active)
            Text("تقدرين توقفين أو تتخطين أي حركة. لا توجد جرعات موثقة لهذا التقسيم، لذلك الحفظ يسجل الإكمال والمدة فقط.")
                .font(.footnote).foregroundStyle(.secondary)
        }
    }
}

private struct FoodEntry: Identifiable, Codable {
    var id = UUID()
    var date = Date()
    var meal: String
    var name: String
    var serving = ""
    var calories: Double
    var caloriesPer100g: Double?
    var protein: Double?
    var proteinPer100g: Double?
    var ingredients = ""
    var barcode = ""

    enum CodingKeys: String, CodingKey { case id, date, meal, name, serving, calories, caloriesPer100g, protein, proteinPer100g, ingredients, barcode }
    init(id: UUID = UUID(), date: Date = Date(), meal: String, name: String, serving: String = "", calories: Double,
         caloriesPer100g: Double? = nil, protein: Double? = nil, proteinPer100g: Double? = nil, ingredients: String = "", barcode: String = "") {
        self.id = id; self.date = date; self.meal = meal; self.name = name; self.serving = serving
        self.calories = calories; self.caloriesPer100g = caloriesPer100g; self.protein = protein
        self.proteinPer100g = proteinPer100g; self.ingredients = ingredients; self.barcode = barcode
    }
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decodeIfPresent(UUID.self, forKey: .id) ?? UUID()
        date = try c.decodeIfPresent(Date.self, forKey: .date) ?? Date()
        meal = try c.decodeIfPresent(String.self, forKey: .meal) ?? "سناك"
        name = try c.decodeIfPresent(String.self, forKey: .name) ?? ""
        serving = try c.decodeIfPresent(String.self, forKey: .serving) ?? ""
        calories = try c.decodeIfPresent(Double.self, forKey: .calories) ?? 0
        caloriesPer100g = try c.decodeIfPresent(Double.self, forKey: .caloriesPer100g)
        protein = try c.decodeIfPresent(Double.self, forKey: .protein)
        proteinPer100g = try c.decodeIfPresent(Double.self, forKey: .proteinPer100g)
        ingredients = try c.decodeIfPresent(String.self, forKey: .ingredients) ?? ""
        barcode = try c.decodeIfPresent(String.self, forKey: .barcode) ?? ""
    }
}

private enum FoodScanMode: String, Identifiable { case barcode, label; var id: String { rawValue } }

@MainActor
private final class FoodStore: ObservableObject {
    @Published private(set) var entries: [FoodEntry]
    private let key = "fit.food.entries.v1"
    init() { entries = (try? JSONDecoder().decode([FoodEntry].self, from: UserDefaults.standard.data(forKey: key) ?? Data())) ?? [] }
    func save(_ entry: FoodEntry) {
        if let i = entries.firstIndex(where: { $0.id == entry.id }) { entries[i] = entry }
        else { entries.append(entry) }
        entries.sort { $0.date > $1.date }; persist()
    }
    func delete(_ entry: FoodEntry) { entries.removeAll { $0.id == entry.id }; persist() }
    private func persist() { UserDefaults.standard.set(try? JSONEncoder().encode(entries), forKey: key) }
}

private struct FoodTab: View {
    @StateObject private var store = FoodStore()
    @AppStorage("fit.food.calorieGoal.v1") private var calorieGoal = 0.0
    @AppStorage("fit.food.proteinGoal.v1") private var proteinGoal = 0.0
    @State private var editing: FoodEntry?
    @State private var isAdding = false
    private let meals = ["فطور", "غداء", "عشاء", "سناك"]
    private var todayEntries: [FoodEntry] { store.entries.filter { Calendar.current.isDateInToday($0.date) } }
    private var calorieTotal: Double { todayEntries.reduce(0) { $0 + $1.calories } }
    private var proteinTotal: Double { todayEntries.compactMap(\.protein).reduce(0, +) }
    var body: some View {
        NavigationStack {
            List {
                Section("هدفك اليومي") {
                    if calorieGoal > 0 {
                        LabeledContent("السعرات المسجلة يدويًا", value: "\(calorieTotal.formatted(.number.precision(.fractionLength(0...1)))) سعرة")
                        LabeledContent("المتبقي", value: "\((calorieGoal - calorieTotal).formatted(.number.precision(.fractionLength(0...1)))) سعرة")
                    } else { Text("حددي هدف السعرات إذا يناسبك؛ تركه فارغًا خيار متاح.").foregroundStyle(.secondary) }
                    if proteinGoal > 0 {
                        LabeledContent("البروتين المسجّل يدويًا", value: "\(proteinTotal.formatted(.number.precision(.fractionLength(0...1)))) غ")
                        LabeledContent("المتبقي", value: "\((proteinGoal - proteinTotal).formatted(.number.precision(.fractionLength(0...1)))) غ")
                    }
                    NavigationLink("تعديل الأهداف") { FoodGoalsView(calorieGoal: $calorieGoal, proteinGoal: $proteinGoal) }
                    Text("ما سجلتِ وجبة تظهر كغياب سجل، مو صفر. المدخلات هنا يدوية ومحلية ولا تندمج مع إجماليات «صحتي».")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                ForEach(meals, id: \.self) { meal in
                    Section(meal) {
                        let rows = todayEntries.filter { $0.meal == meal }
                        if rows.isEmpty { Text("ما سجلتِ \(meal) اليوم.").foregroundStyle(.secondary) }
                        ForEach(rows) { item in
                            Button { editing = item } label: {
                                HStack {
                                    VStack(alignment: .leading) {
                                        Text(item.name)
                                        Text("\(item.calories.formatted(.number.precision(.fractionLength(0...1)))) سعرة" + (item.protein.map { " · \($0.formatted(.number.precision(.fractionLength(0...1)))) غ بروتين" } ?? ""))
                                            .font(.caption).foregroundStyle(.secondary)
                                    }
                                    Spacer(); Image(systemName: "pencil").foregroundStyle(.secondary)
                                }
                            }.buttonStyle(.plain)
                            .swipeActions { Button("حذف", role: .destructive) { store.delete(item) } }
                        }
                    }
                }
                Section { Button { isAdding = true } label: { Label("إضافة وجبة", systemImage: "plus") } }
            }
            .navigationTitle("أكلي")
            .listStyle(.insetGrouped).scrollContentBackground(.hidden).background(FitPalette.page)
            .sheet(isPresented: $isAdding) { FoodEntryEditor(meals: meals) { store.save($0) } }
            .sheet(item: $editing) { entry in FoodEntryEditor(meals: meals, entry: entry) { store.save($0) } }
        }
    }
}

private func parseArabicNumber(_ raw: String) -> Double? {
    let arabic = Array("٠١٢٣٤٥٦٧٨٩")
    var normalized = raw
    for (index, digit) in arabic.enumerated() { normalized = normalized.replacingOccurrences(of: String(digit), with: String(index)) }
    normalized = normalized.replacingOccurrences(of: "٫", with: ".")
        .replacingOccurrences(of: "٬", with: "")
        .replacingOccurrences(of: "،", with: ".")
        .replacingOccurrences(of: ",", with: ".")
        .replacingOccurrences(of: " ", with: "")
    guard let value = Double(normalized), value.isFinite, value >= 0 else { return nil }
    return value
}

private struct FoodGoalsView: View {
    @Binding var calorieGoal: Double
    @Binding var proteinGoal: Double
    @State private var calories = ""
    @State private var protein = ""
    var body: some View {
        Form {
            TextField("السعرات (اختياري)", text: $calories).keyboardType(.decimalPad)
            TextField("البروتين بالغرام (اختياري)", text: $protein).keyboardType(.decimalPad)
            Button("حفظ الأهداف") {
                calorieGoal = parseArabicNumber(calories) ?? 0; proteinGoal = parseArabicNumber(protein) ?? 0
            }.disabled(calories.trimmingCharacters(in: .whitespaces).isEmpty && protein.trimmingCharacters(in: .whitespaces).isEmpty)
            Button("مسح الأهداف") { calorieGoal = 0; proteinGoal = 0; calories = ""; protein = "" }
                .foregroundStyle(.red)
        }
        .navigationTitle("الأهداف اليومية")
        .scrollContentBackground(.hidden).background(FitPalette.page)
        .onAppear { calories = calorieGoal > 0 ? String(Int(calorieGoal)) : ""; protein = proteinGoal > 0 ? String(Int(proteinGoal)) : "" }
    }
}

private struct FoodEntryEditor: View {
    let meals: [String]
    var entry: FoodEntry?
    let onSave: (FoodEntry) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var meal = "فطور"
    @State private var name = ""
    @State private var calories = ""
    @State private var protein = ""
    var body: some View {
        NavigationStack {
            Form {
                Button("إلغاء") { dismiss() }
                Picker("الوجبة", selection: $meal) { ForEach(meals, id: \.self) { Text($0) } }
                TextField("اسم المنتج أو الوجبة", text: $name)
                TextField("السعرات حسب ما تعرفينه", text: $calories).keyboardType(.decimalPad)
                TextField("البروتين بالغرام (اختياري)", text: $protein).keyboardType(.decimalPad)
                Text("راجعي بطاقة المنتج بنفسك؛ ما نخمن القيم من الاسم أو الصورة.").font(.footnote).foregroundStyle(.secondary)
                Button(entry == nil ? "حفظ الوجبة" : "تحديث الوجبة") {
                    var value = entry ?? FoodEntry(meal: meal, name: name, calories: 0, protein: nil)
                    value.meal = meal; value.name = name.trimmingCharacters(in: .whitespacesAndNewlines)
                    value.calories = parseArabicNumber(calories) ?? 0; value.protein = parseArabicNumber(protein)
                    onSave(value); dismiss()
                }.disabled(name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || parseArabicNumber(calories) == nil)
            }
            .navigationTitle(entry == nil ? "إضافة وجبة" : "تعديل وجبة")
            .scrollContentBackground(.hidden).background(FitPalette.page)
            .onAppear {
                guard let entry else { return }
                meal = entry.meal; name = entry.name; calories = String(entry.calories); protein = entry.protein.map { String($0) } ?? ""
            }
        }
    }
}

private struct Habit: Identifiable, Codable {
    var id = UUID()
    var name: String
    var alternative: String
}

@MainActor
private final class HabitStore: ObservableObject {
    @Published private(set) var habits: [Habit]
    @Published private(set) var completed: Set<String>
    private let habitsKey = "fit.habits.list.v1"
    private let historyKey = "fit.habits.history.v1"
    init() {
        habits = (try? JSONDecoder().decode([Habit].self, from: UserDefaults.standard.data(forKey: habitsKey) ?? Data())) ?? []
        completed = (try? JSONDecoder().decode(Set<String>.self, from: UserDefaults.standard.data(forKey: historyKey) ?? Data())) ?? []
    }
    func isDone(_ habit: Habit, on date: Date = Date()) -> Bool { completed.contains(key(habit, on: date)) }
    func toggle(_ habit: Habit) { let k = key(habit, on: Date()); if completed.contains(k) { completed.remove(k) } else { completed.insert(k) }; persist() }
    func add(name: String, alternative: String) {
        let n = name.trimmingCharacters(in: .whitespacesAndNewlines); guard !n.isEmpty else { return }
        habits.append(Habit(name: n, alternative: alternative.trimmingCharacters(in: .whitespacesAndNewlines))); persist()
    }
    func remove(_ habit: Habit) { habits.removeAll { $0.id == habit.id }; persist() }
    func move(_ id: UUID, by delta: Int) {
        guard let i = habits.firstIndex(where: { $0.id == id }) else { return }
        let j = min(max(i + delta, 0), habits.count - 1); guard i != j else { return }
        habits.swapAt(i, j); persist()
    }
    private func key(_ habit: Habit, on date: Date) -> String {
        let c = Calendar.current.dateComponents([.year, .month, .day], from: date)
        return "\(c.year ?? 0)-\(c.month ?? 0)-\(c.day ?? 0):\(habit.id.uuidString)"
    }
    private func persist() {
        UserDefaults.standard.set(try? JSONEncoder().encode(habits), forKey: habitsKey)
        UserDefaults.standard.set(try? JSONEncoder().encode(completed), forKey: historyKey)
    }
}

private struct TodayHabitsSection: View {
    @StateObject private var store = HabitStore()
    @State private var adding = false
    var body: some View {
        Section("عادات اليوم") {
            if store.habits.isEmpty { Text("اختاري العادات اللي تبين تتابعينها. ما فيه قائمة مفروضة.").foregroundStyle(.secondary) }
            ForEach(store.habits) { habit in
                let index = store.habits.firstIndex(where: { $0.id == habit.id }) ?? 0
                VStack(alignment: .leading, spacing: 6) {
                    HStack(spacing: 8) {
                        Button { store.toggle(habit) } label: {
                            Label(habit.name, systemImage: store.isDone(habit) ? "checkmark.circle.fill" : "circle")
                        }.buttonStyle(.plain)
                        Spacer(minLength: 4)
                        Button { store.move(habit.id, by: -1) } label: { Image(systemName: "chevron.up").frame(width: 40, height: 40) }.disabled(index == 0).accessibilityLabel("نقل للأعلى")
                        Button { store.move(habit.id, by: 1) } label: { Image(systemName: "chevron.down").frame(width: 40, height: 40) }.disabled(index == store.habits.count - 1).accessibilityLabel("نقل للأسفل")
                        Button(role: .destructive) { store.remove(habit) } label: { Image(systemName: "trash").frame(width: 40, height: 40) }.accessibilityLabel("إزالة \(habit.name)")
                    }
                    if !habit.alternative.isEmpty { Text("خطتي البديلة: \(habit.alternative)").font(.caption).foregroundStyle(.secondary) }
                }
            }
            Text("مثال للخطة البديلة: إذا ضاق وقتي، بسوي دقيقتين فقط.").font(.footnote).foregroundStyle(.secondary)
            Button { adding = true } label: { Label("إضافة عادة", systemImage: "plus") }
        }
        .sheet(isPresented: $adding) { HabitEditor { name, alternative in store.add(name: name, alternative: alternative) } }
    }
}

private struct HabitEditor: View {
    let onSave: (String, String) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""
    @State private var alternative = ""
    var body: some View {
        NavigationStack {
            Form {
                TextField("اسم العادة", text: $name)
                TextField("خطتي البديلة (اختياري)", text: $alternative, axis: .vertical).lineLimit(2...4)
                Text("مثال للخطة البديلة: إذا ضاق وقتي، بسوي دقيقتين فقط.").font(.footnote).foregroundStyle(.secondary)
                Button("إضافة") { onSave(name, alternative); dismiss() }.disabled(name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            }.navigationTitle("إضافة عادة")
                .scrollContentBackground(.hidden).background(FitPalette.page)
            .toolbar { ToolbarItemGroup(placement: .topBarTrailing) { Button("إلغاء") { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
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
    @EnvironmentObject private var workout: WorkoutSessionModel

    var body: some View {
        NavigationStack {
            List {
                Section {
                    VStack(alignment: .leading, spacing: 14) {
                        HStack(spacing: 12) {
                            FitBrandMark()
                            VStack(alignment: .leading, spacing: 3) {
                                Text("WEJDAN FIT").font(.caption.weight(.heavy)).tracking(1.2)
                                Text("رحلتك، بطريقتك").font(.caption).foregroundStyle(.white.opacity(0.85))
                            }
                            Spacer(minLength: 0)
                        }
                        Text("أهلًا بكِ في فيت وجدان").font(.system(.title2, design: .serif, weight: .bold))
                        Text("اختاري اللي يناسب وقتك وطاقتك اليوم.").font(.subheadline).foregroundStyle(.white.opacity(0.9))
                        Button(action: openTraining) {
                            Label(workout.session?.status == .active || workout.session?.status == .paused ? "كمّلي التمرين" : "ابدئي تمرين اليوم",
                                  systemImage: "figure.run")
                                .frame(maxWidth: .infinity, minHeight: 48)
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(.white)
                        .foregroundStyle(Color(hex: 0x303E77))
                    }
                    .padding(18)
                    .foregroundStyle(.white)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(FitPalette.hero, in: RoundedRectangle(cornerRadius: 23, style: .continuous))
                }
                .listRowBackground(Color.clear)
                .listRowInsets(EdgeInsets(top: 10, leading: 16, bottom: 8, trailing: 16))
                Section {
                    NavigationLink { CycleCalendarView() } label: {
                        Label("تقويم الدورة", systemImage: "calendar")
                    }
                }
                TodayHabitsSection()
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
            .navigationTitle("اليوم")
            .navigationBarTitleDisplayMode(.inline)
            .toolbarBackground(FitPalette.surface, for: .navigationBar)
            .toolbarBackground(.visible, for: .navigationBar)
            .listStyle(.insetGrouped)
            .scrollContentBackground(.hidden)
            .background(FitPalette.page)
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
        .listStyle(.insetGrouped).scrollContentBackground(.hidden).background(FitPalette.page)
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
                                    Text(date.formatted(.dateTime.day())).frame(maxWidth: .infinity, minHeight: 44)
                                    Circle().fill(count > 0 ? FitPalette.brand : .clear).frame(width: 5, height: 5)
                                }
                                .background(calendar.isDate(date, inSameDayAs: selectedDay) ? FitPalette.brand.opacity(0.16) : .clear,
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
        .listStyle(.insetGrouped).scrollContentBackground(.hidden).background(FitPalette.page)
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
        .listStyle(.insetGrouped).scrollContentBackground(.hidden).background(FitPalette.page)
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
