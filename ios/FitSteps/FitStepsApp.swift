import SwiftUI
import HealthKit

@main
struct FitStepsApp: App {
    var body: some Scene {
        WindowGroup { FitTabsView().environment(\.layoutDirection, .rightToLeft) }
    }
}

private struct FitTabsView: View {
    @State private var tab: Int = 0
    @State private var sharedWorkspace = false
    @StateObject private var training = FocusTrainingStore()
    var body: some View {
        TabView(selection: $tab) {
            StepsView(openTraining: {
                if training.state.run == nil,
                   let day = training.state.plan?.day(on: .now, through: training.state.approvedWeek ?? 0),
                   training.state.steps(for: day, short: true) != nil {
                    training.start(day, short: true, practice: false, trial: nil)
                }
                tab = 1
            }, openFood: { tab = 2 }, openWorkspace: { sharedWorkspace = true }).tag(0).tabItem { Label("اليوم", systemImage: "sun.max") }
            WorkoutLandingView().tag(1).tabItem { Label("تماريني", systemImage: "figure.strengthtraining.traditional") }
            NutritionView().tag(2).tabItem { Label("أكلي", systemImage: "fork.knife") }
            ProgressViewScreen().tag(3).tabItem { Label("تقدّمي", systemImage: "chart.xyaxis.line") }
        }
        .environmentObject(training)
        .tint(.purple)
        .fullScreenCover(isPresented: $sharedWorkspace) { SharedWorkspaceView() }
    }
}

private struct Habit: Codable, Identifiable, Equatable {
    var id: UUID = UUID()
    var name: String
    var alternative: String?
    var isActive = true
}

@MainActor
private final class HabitsStore: ObservableObject {
    @Published private(set) var habits: [Habit] = []
    @Published private(set) var completed = Set<UUID>()
    private let defaults = UserDefaults.standard
    private var habitsKey = "fit.habits"
    private var todayKey: String {
        let parts = Calendar.current.dateComponents([.year, .month, .day], from: .now)
        return "fit.habits.day.\(parts.year ?? 0)-\(parts.month ?? 0)-\(parts.day ?? 0)"
    }
    func load() {
        if let data = defaults.data(forKey: habitsKey), let value = try? JSONDecoder().decode([Habit].self, from: data) { habits = value }
        else { habits = [] }
        if let data = defaults.data(forKey: todayKey), let value = try? JSONDecoder().decode(Set<UUID>.self, from: data) { completed = value }
        else { completed = [] }
    }
    func add(_ name: String, alternative: String) {
        let clean = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty, !habits.contains(where: { $0.name.localizedCaseInsensitiveCompare(clean) == .orderedSame }) else { return }
        let plan = alternative.trimmingCharacters(in: .whitespacesAndNewlines)
        habits.append(Habit(name: clean, alternative: plan.isEmpty ? nil : plan)); persistHabits()
    }
    func toggle(_ habit: Habit) {
        if completed.contains(habit.id) { completed.remove(habit.id) } else { completed.insert(habit.id) }
        if let data = try? JSONEncoder().encode(completed) { defaults.set(data, forKey: todayKey) }
    }
    func deactivate(_ offsets: IndexSet) {
        let active = habits.filter(\.isActive)
        let selected = Set(offsets.map { active[$0].id })
        for index in habits.indices where selected.contains(habits[index].id) { habits[index].isActive = false }
        persistHabits()
    }
    func move(_ offsets: IndexSet, to destination: Int) {
        var active = habits.filter(\.isActive)
        active.move(fromOffsets: offsets, toOffset: destination)
        let ordered = active.map(\.id)
        let rank = Dictionary(uniqueKeysWithValues: ordered.enumerated().map { ($1, $0) })
        habits.sort { (rank[$0.id] ?? Int.max) < (rank[$1.id] ?? Int.max) }
        persistHabits()
    }
    private func persistHabits() {
        if let data = try? JSONEncoder().encode(habits) { defaults.set(data, forKey: habitsKey) }
    }
}

private struct DailyHabitSection: View {
    @StateObject private var store = HabitsStore()
    @Environment(\.editMode) private var editMode
    @State private var newName = ""
    @State private var newAlternative = ""
    @State private var adding = false
    var body: some View {
        Section {
            let active = store.habits.filter(\.isActive)
            if active.isEmpty {
                Text("ما اخترتِ عادات لليوم. أضيفي ما يناسبك وقت ما تشائين.").font(.footnote).foregroundStyle(.secondary)
            } else {
                ForEach(active) { habit in
                    Button { store.toggle(habit) } label: {
                        Label(habit.name, systemImage: store.completed.contains(habit.id) ? "checkmark.circle.fill" : "circle")
                            .foregroundStyle(store.completed.contains(habit.id) ? .purple : .primary)
                    }
                    .buttonStyle(.plain)
                    .accessibilityValue(store.completed.contains(habit.id) ? "مكتملة اليوم" : "غير مكتملة اليوم")
                    if let alternative = habit.alternative, !alternative.isEmpty {
                        Text("خطتي البديلة: " + alternative).font(.caption).foregroundStyle(.secondary)
                    }
                }
                .onMove(perform: store.move)
                .onDelete(perform: store.deactivate)
            }
            Button("إضافة عادة", systemImage: "plus") { adding = true }
        } header: {
            HStack {
                Text("عاداتي")
                Spacer()
                Button(editMode?.wrappedValue == .active ? "تم" : "ترتيب") {
                    withAnimation {
                        editMode?.wrappedValue = editMode?.wrappedValue == .active ? .inactive : .active
                    }
                }
                .font(.caption)
            }
        }
        .onAppear { store.load() }
        .onReceive(NotificationCenter.default.publisher(for: Notification.Name.NSSystemTimeZoneDidChange)) { _ in store.load() }
        .alert("إضافة عادة", isPresented: $adding) {
            TextField("اسم العادة", text: $newName)
            TextField("خطتي البديلة (اختياري)", text: $newAlternative)
            Button("إلغاء", role: .cancel) { newName = ""; newAlternative = "" }
            Button("إضافة") { store.add(newName, alternative: newAlternative); newName = ""; newAlternative = "" }
        } message: {
            Text("الخطة البديلة مثالها: إذا ضاق وقتي، أكتفي بخطوة صغيرة. إيقاف العادة ما يمسح سجلها.")
        }
    }
}

private struct MealEntry: Codable, Identifiable, Equatable {
    var id: UUID = UUID()
    var name: String
    var calories: Int
    var meal: MealKind
    var snackSlot: Int = 1
    var createdAt: Date = .now
    var labelText: String?
    var barcode: String?
}

private enum MealKind: String, Codable, CaseIterable, Identifiable {
    case breakfast, lunch, dinner, snack
    var id: String { rawValue }
    var title: String {
        switch self {
        case .breakfast: "فطور"
        case .lunch: "غداء"
        case .dinner: "عشاء"
        case .snack: "سناك"
        }
    }
}

@MainActor
private final class MealLog: ObservableObject {
    @Published private(set) var entries: [MealEntry] = []
    @Published private(set) var saved: [MealEntry] = []
    private let savedKey = "fit.meals.templates.v1"
    private let defaults = UserDefaults.standard
    private var key: String {
        let parts = Calendar.current.dateComponents([.year, .month, .day], from: .now)
        return "fit.meals.local.\(parts.year ?? 0)-\(parts.month ?? 0)-\(parts.day ?? 0)"
    }
    func load() {
        if let data = defaults.data(forKey: savedKey), let decoded = try? JSONDecoder().decode([MealEntry].self, from: data) {
            saved = decoded
        }
        guard let data = defaults.data(forKey: key), let decoded = try? JSONDecoder().decode([MealEntry].self, from: data) else {
            entries = []; return
        }
        entries = decoded
    }
    func save(_ entry: MealEntry) {
        if let index = entries.firstIndex(where: { $0.id == entry.id }) { entries[index] = entry }
        else { entries.append(entry) }
        persist()
    }
    func saveTemplate(_ entry: MealEntry) {
        if let index = saved.firstIndex(where: { $0.id == entry.id }) { saved[index] = entry }
        else { saved.append(entry) }
        if let data = try? JSONEncoder().encode(saved) { defaults.set(data, forKey: savedKey) }
    }
    func deleteTemplate(_ entry: MealEntry) {
        saved.removeAll { $0.id == entry.id }
        if let data = try? JSONEncoder().encode(saved) { defaults.set(data, forKey: savedKey) }
    }
    func delete(_ entry: MealEntry) { entries.removeAll { $0.id == entry.id }; persist() }
    private func persist() {
        if let data = try? JSONEncoder().encode(entries) { defaults.set(data, forKey: key) }
    }
}

private struct NutritionView: View {
    @StateObject private var log = MealLog()
    @StateObject private var water = WaterLog()
    @Environment(\.scenePhase) private var scenePhase
    @AppStorage("fit.dailyCalorieGoal") private var storedGoal = 0
    @AppStorage("fit.snackCount") private var snackCount = 1
    @AppStorage("fit.waterGoalML") private var waterGoalML = 0
    @State private var editing: MealEntry?
    @State private var addingTemplate: MealEntry?
    @State private var addingMeal: MealKind?
    @State private var selectedSnackSlot = 1
    @State private var showingGoal = false
    @State private var showingMealPlan = false
    @AppStorage("fit.mealPlan.v1") private var mealPlanData = Data()
    private var mealPlan: [MealKind: MealPreference] {
        (try? JSONDecoder().decode([MealKind: MealPreference].self, from: mealPlanData)) ?? [:]
    }
    @State private var showingWaterGoal = false
    @State private var showingWaterAmount = false
    private var goal: Int? { storedGoal > 0 ? storedGoal : nil }
    private var total: Int { log.entries.reduce(0) { $0 + $1.calories } }

    var body: some View {
        NavigationStack {
            List {
                Section("ملخص اليوم") {
                    HStack(alignment: .firstTextBaseline) {
                        VStack(alignment: .leading, spacing: 5) {
                            Text("الهدف اليومي").font(.caption).foregroundStyle(.secondary)
                            Text(goal.map { "\($0.formatted()) سعرة" } ?? "حددي هدفك").font(.headline)
                        }
                        Spacer()
                        Button("تعديل الهدف") { showingGoal = true }
                    }
                    LabeledContent("المسجّل من فيت", value: log.entries.isEmpty ? "ما سجّلتِ" : "\(total.formatted()) سعرة")
                    if let goal {
                        LabeledContent("المتبقي", value: log.entries.isEmpty ? "يظهر بعد أول تسجيل" : "\(max(0, goal - total).formatted()) سعرة")
                        if MealKind.allCases.filter({ $0 != .snack }).contains(where: { kind in !log.entries.contains(where: { $0.meal == kind }) }) {
                            Text("بعض الوجبات الرئيسية بلا سجل؛ اليوم غير مكتمل.").font(.footnote).foregroundStyle(.secondary)
                        }
                    } else {
                        Text("ما فيه هدف مضبوط بعد. السجلات تبقى محفوظة على هذا الجهاز.").font(.footnote).foregroundStyle(.secondary)
                    }
                    Text("مصدر الأكل: إدخالات فيت فقط؛ قراءات التغذية من صحتي منفصلة ولا تُضاف لهذا الإجمالي.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                Section("تنظيم اليوم") {
                    Stepper("عدد السناكات: \(snackCount)", value: $snackCount, in: 0...6)
                    Button("أوقات ونطاقات الوجبات") { showingMealPlan = true }
                    Text("أوقات تختارينها حسب يومك. ما فيه فاصل مفروض بين الوجبات.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                if !log.saved.isEmpty {
                    Section("وجباتي المحفوظة") {
                        ForEach(log.saved) { template in
                            Button {
                                var copy = template; copy.id = UUID(); copy.createdAt = .now
                                if copy.meal == .snack && copy.snackSlot > max(1, snackCount) { copy.snackSlot = 1 }
                                addingTemplate = copy
                            } label: { Label(template.name, systemImage: "bookmark") }
                        }.onDelete { offsets in
                            let selected = offsets.map { log.saved[$0] }
                            selected.forEach(log.deleteTemplate)
                        }
                    }
                }
                Section("الماء") {
                    LabeledContent("المسجّل من فيت", value: water.entries.isEmpty ? "ما سجّلتِ" : "\(water.total.formatted()) مل")
                    if waterGoalML > 0 {
                        LabeledContent("هدفك الاختياري", value: "\(waterGoalML.formatted()) مل")
                        if !water.entries.isEmpty {
                            LabeledContent("المتبقي للوصول لهدفك", value: "\(max(0, waterGoalML - water.total).formatted()) مل")
                        }
                    } else {
                        Text("اختاري هدفًا شخصيًا إذا رغبتِ؛ ما فيه هدف افتراضي مفروض.")
                            .font(.footnote).foregroundStyle(.secondary)
                    }
                    HStack {
                        Button("+ ٢٥٠ مل") { water.add(250) }
                            .buttonStyle(.bordered)
                        Button("+ ٥٠٠ مل") { water.add(500) }
                            .buttonStyle(.bordered)
                    }
                    HStack {
                        Button("كمية أخرى") { showingWaterAmount = true }
                        Spacer()
                        Button("تعديل الهدف") { showingWaterGoal = true }
                    }
                    if waterGoalML > 0 {
                        Button("إزالة هدف الماء", role: .destructive) { waterGoalML = 0 }
                    }
                    if !water.entries.isEmpty {
                        Button("تراجع عن آخر إضافة", role: .destructive) { water.undoLast() }
                    }
                    Text("تسجيل يدوي على هذا الجهاز، منفصل عن قراءات الماء في «صحتي».")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                ForEach([MealKind.breakfast, .lunch, .dinner]) { kind in
                    mealSection(kind: kind, title: kind.title, snackSlot: nil)
                }
                let visibleSnacks = max(snackCount, log.entries.filter { $0.meal == .snack }.map(\.snackSlot).max() ?? 0)
                if visibleSnacks > 0 {
                    ForEach(1...visibleSnacks, id: \.self) { slot in
                        mealSection(kind: .snack, title: "سناك \(slot)", snackSlot: slot)
                    }
                }
            }
            .navigationTitle("أكلي اليوم")
            .onAppear { log.load() }
            .onAppear { water.load() }
            .onChange(of: scenePhase) { phase in if phase == .active { log.load() } }
            .onChange(of: scenePhase) { phase in if phase == .active { water.load() } }
            .onReceive(NotificationCenter.default.publisher(for: Notification.Name.NSSystemTimeZoneDidChange)) { _ in log.load() }
            .onReceive(NotificationCenter.default.publisher(for: Notification.Name.NSSystemTimeZoneDidChange)) { _ in water.load() }
            .sheet(item: $editing) { item in
                MealEditor(entry: item, onSave: { log.save($0) }, saveTemplate: log.saveTemplate)
            }
            .sheet(item: $addingTemplate) { copy in
                MealEditor(entry: copy, isNew: true, onSave: { log.save($0) })
            }
            .sheet(item: $addingMeal) { kind in
                MealEditor(entry: MealEntry(name: "", calories: 0, meal: kind, snackSlot: selectedSnackSlot), isNew: true, onSave: { log.save($0) }, saveTemplate: log.saveTemplate)
            }
            .sheet(isPresented: $showingMealPlan) {
                MealPlanEditor(plan: mealPlan) {
                    if let data = try? JSONEncoder().encode($0) { mealPlanData = data }
                }
            }
            .sheet(isPresented: $showingGoal) {
                GoalEditor(goal: storedGoal) { storedGoal = $0 }
            }
            .sheet(isPresented: $showingWaterGoal) {
                MilliliterEditor(title: "هدف الماء", initial: waterGoalML > 0 ? waterGoalML : 2000, action: { waterGoalML = $0 })
            }
            .sheet(isPresented: $showingWaterAmount) {
                MilliliterEditor(title: "إضافة ماء", initial: 250, action: { water.add($0) })
            }
        }
    }

    @ViewBuilder private func mealSection(kind: MealKind, title: String, snackSlot: Int?) -> some View {
        Section {
            if let preference = mealPlan[kind] {
                if let low = preference.minimum, let high = preference.maximum {
                    LabeledContent("نطاقك التقديري", value: "\(low.formatted())–\(high.formatted()) سعرة")
                }
                if !preference.time.isEmpty { LabeledContent("وقتك المقترح", value: preference.time) }
            }
            let meals = log.entries.filter { $0.meal == kind && (snackSlot == nil || $0.snackSlot == snackSlot) }
            if meals.isEmpty {
                Text("ما سجّلتِ \(title.lowercased()) بعد.").font(.footnote).foregroundStyle(.secondary)
            } else {
                ForEach(meals) { item in
                    Button { editing = item } label: {
                        LabeledContent(item.name, value: "\(item.calories.formatted()) سعرة")
                            .foregroundStyle(.primary)
                    }
                    .accessibilityHint("اضغطي لتعديل هذا السجل")
                }
                .onDelete { offsets in
                    for index in offsets.sorted(by: >) { log.delete(meals[index]) }
                }
            }
            Button("إضافة \(title)", systemImage: "plus") {
                selectedSnackSlot = snackSlot ?? 1; addingMeal = kind
            }
        } header: { Text(title) }
    }
}

private struct MealEditor: View {
    @Environment(\.dismiss) private var dismiss
    @State var entry: MealEntry
    var isNew = false
    let onSave: (MealEntry) -> Void
    let saveTemplate: ((MealEntry) -> Void)?
    @State private var keepTemplate = false
    @State private var caloriesText: String
    @State private var showsScan = false
    init(entry: MealEntry, isNew: Bool = false, onSave: @escaping (MealEntry) -> Void, saveTemplate: ((MealEntry) -> Void)? = nil) {
        _entry = State(initialValue: entry); _caloriesText = State(initialValue: isNew && entry.name.isEmpty ? "" : String(entry.calories))
        self.isNew = isNew; self.onSave = onSave; self.saveTemplate = saveTemplate
    }
    private var calories: Int? {
        let normalized = caloriesText.map { character in
            if let value = character.wholeNumberValue, (0...9).contains(value) { return String(value) }
            return String(character)
        }.joined()
        return Int(normalized).flatMap { $0 >= 0 && $0 <= 100_000 ? $0 : nil }
    }
    var body: some View {
        NavigationStack {
            Form {
                if isNew {
                    Button("قراءة صورة الملصق أو الباركود", systemImage: "barcode.viewfinder") { showsScan = true }
                }
                TextField("اسم الوجبة أو العنصر", text: $entry.name)
                TextField("السعرات المسجّلة (يمكن ٠)", text: $caloriesText).keyboardType(.numberPad)
                Picker("الوجبة", selection: $entry.meal) { ForEach(MealKind.allCases) { Text($0.title).tag($0) } }
                if let label = entry.labelText {
                    TextField("نص الملصق أو المكونات", text: Binding(get: { entry.labelText ?? label }, set: { entry.labelText = $0 }), axis: .vertical)
                        .lineLimit(2...5)
                }
                if let barcode = entry.barcode { LabeledContent("الباركود", value: barcode) }
                if saveTemplate != nil { Toggle("احتفظي بها في وجباتي المحفوظة", isOn: $keepTemplate) }
                Text("أدخلي القيمة من ملصق المنتج أو مصدرك. لا يحفظ السجل إلا بعد ضغط حفظ.")
                    .font(.footnote).foregroundStyle(.secondary)
            }
            .sheet(isPresented: $showsScan) {
                FoodLabelScan { name, suggestion, labelText, barcode in
                    if !name.isEmpty { entry.name = name }
                    if let suggestion { caloriesText = String(suggestion) }
                    entry.labelText = labelText; entry.barcode = barcode
                }
            }
            .navigationTitle(isNew ? "إضافة سجل" : "تعديل السجل")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("إلغاء") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("حفظ") {
                        guard let calories else { return }
                        entry.name = entry.name.trimmingCharacters(in: .whitespacesAndNewlines)
                        entry.calories = calories
                        onSave(entry)
                        if keepTemplate { saveTemplate?(entry) }
                        dismiss()
                    }.disabled(entry.name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || calories == nil)
                }
            }
        }
    }
}

private struct GoalEditor: View {
    @Environment(\.dismiss) private var dismiss
    @State private var text: String
    let onSave: (Int) -> Void
    init(goal: Int, onSave: @escaping (Int) -> Void) { _text = State(initialValue: goal > 0 ? String(goal) : ""); self.onSave = onSave }
    private var value: Int? { Int(text).flatMap { $0 > 0 ? $0 : nil } }
    var body: some View {
        NavigationStack {
            Form {
                TextField("سعرة في اليوم", text: $text).keyboardType(.numberPad)
                Text("هدفك اختيار قابل للتعديل، ولا توجد رسالة تقييم أو لوم عند عدم بلوغه.").font(.footnote).foregroundStyle(.secondary)
            }
            .navigationTitle("الهدف اليومي")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("إلغاء") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("حفظ") { if let value { onSave(value); dismiss() } }.disabled(value == nil) }
            }
        }
    }
}

private struct WaterEntry: Codable, Identifiable {
    var id = UUID()
    let amountML: Int
    let createdAt: Date
}

@MainActor
private final class WaterLog: ObservableObject {
    @Published private(set) var entries: [WaterEntry] = []
    private let defaults = UserDefaults.standard
    private var key: String {
        let day = Calendar.current.dateComponents([.year, .month, .day], from: .now)
        return "fit.water.local.\(day.year ?? 0)-\(day.month ?? 0)-\(day.day ?? 0)"
    }
    var total: Int { entries.reduce(0) { $0 + $1.amountML } }
    func load() {
        guard let data = defaults.data(forKey: key), let saved = try? JSONDecoder().decode([WaterEntry].self, from: data) else {
            entries = []; return
        }
        entries = saved
    }
    func add(_ amount: Int) {
        guard amount > 0, amount <= 5000 else { return }
        entries.append(WaterEntry(amountML: amount, createdAt: .now)); save()
    }
    func undoLast() {
        guard let last = entries.indices.max(by: { entries[$0].createdAt < entries[$1].createdAt }) else { return }
        entries.remove(at: last); save()
    }
    private func save() {
        if let data = try? JSONEncoder().encode(entries) { defaults.set(data, forKey: key) }
    }
}

private struct MilliliterEditor: View {
    @Environment(\.dismiss) private var dismiss
    @State private var amount: Int
    let title: String
    let action: (Int) -> Void
    init(title: String, initial: Int, action: @escaping (Int) -> Void) {
        self.title = title; self.action = action; _amount = State(initialValue: initial)
    }
    var body: some View {
        NavigationStack {
            Form {
                Stepper("\(amount.formatted()) مل", value: $amount, in: 50...5000, step: 50)
                Text(title == "هدف الماء" ? "هذا هدف شخصي اختياري، وليس توصية طبية." : "راجعي الكمية قبل إضافتها إلى سجل اليوم.")
                    .font(.footnote).foregroundStyle(.secondary)
            }
            .navigationTitle(title)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("إلغاء") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("حفظ") { action(amount); dismiss() } }
            }
        }
    }
}

private enum ActivityKind: String, Codable, CaseIterable, Identifiable {
    case walking, running, cycling, strength, mobility, other
    var id: String { rawValue }
    var title: String {
        switch self {
        case .walking: "مشي"
        case .running: "جري"
        case .cycling: "دراجة"
        case .strength: "مقاومة"
        case .mobility: "مرونة"
        case .other: "نشاط آخر"
        }
    }
    var symbol: String {
        switch self {
        case .walking: "figure.walk"
        case .running: "figure.run"
        case .cycling: "bicycle"
        case .strength: "dumbbell"
        case .mobility: "figure.cooldown"
        case .other: "figure.mixed.cardio"
        }
    }
}

private struct ActivityEntry: Codable, Identifiable {
    var id = UUID()
    var kind: ActivityKind
    var minutes: Int
    var note: String
    var createdAt: Date = .now
}

@MainActor
private final class ActivityLog: ObservableObject {
    @Published private(set) var entries: [ActivityEntry] = []
    private let key = "fit.activity.entries"
    private let defaults = UserDefaults.standard
    func load() {
        if let data = defaults.data(forKey: key), let saved = try? JSONDecoder().decode([ActivityEntry].self, from: data) {
            entries = saved
        } else { entries = [] }
    }
    func add(_ entry: ActivityEntry) {
        entries.append(entry); persist()
    }
    func delete(_ entry: ActivityEntry) {
        entries.removeAll { $0.id == entry.id }; persist()
    }
    func entries(on day: Date) -> [ActivityEntry] {
        entries.filter { Calendar.current.isDate($0.createdAt, inSameDayAs: day) }.sorted { $0.createdAt > $1.createdAt }
    }
    private func persist() {
        if let data = try? JSONEncoder().encode(entries) { defaults.set(data, forKey: key) }
    }
}

private struct ActivityEditor: View {
    @Environment(\.dismiss) private var dismiss
    @State private var kind: ActivityKind = .walking
    @State private var minutes = 20
    @State private var note = ""
    let onSave: (ActivityEntry) -> Void
    var body: some View {
        NavigationStack {
            Form {
                Picker("النشاط", selection: $kind) {
                    ForEach(ActivityKind.allCases) { Text($0.title).tag($0) }
                }
                Stepper("المدة: \(minutes) دقيقة", value: $minutes, in: 1...600)
                TextField("ملاحظة اختيارية", text: $note, axis: .vertical)
                Text("سجّلي نشاطًا أنجزتيه بنفسك. هذا السجل يدوي ولا يضيف بيانات إلى «صحتي» أو يبدأ خطة تمرين.")
                    .font(.footnote).foregroundStyle(.secondary)
            }
            .navigationTitle("تسجيل نشاط")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("إلغاء") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("حفظ") {
                        onSave(ActivityEntry(kind: kind, minutes: minutes, note: note.trimmingCharacters(in: .whitespacesAndNewlines)))
                        dismiss()
                    }
                }
            }
        }
    }
}

private struct ProgressViewScreen: View {
    @AppStorage("fit.dailyCalorieGoal") private var goal = 0
    @StateObject private var activity = ActivityLog()
    @Environment(\.scenePhase) private var scenePhase
    @State private var addingActivity = false
    private var days: [Date] {
        let calendar = Calendar.current
        let today = calendar.startOfDay(for: .now)
        return (0..<7).compactMap { offset in calendar.date(byAdding: .day, value: -offset, to: today) }.reversed()
    }
    var body: some View {
        NavigationStack {
            List {
                Section {
                    Button("تسجيل نشاط أنجزتيه", systemImage: "plus.circle.fill") { addingActivity = true }
                    Text("السجل يدوي للنشاط الذي نفّذتيه، ولا يغيّر جدول التمارين أو يكتب إلى «صحتي».")
                        .font(.footnote).foregroundStyle(.secondary)
                } header: { Text("النشاط الرياضي") }
                Section("مراجعة آخر ٧ أيام") {
                    let recent = activity.entries.filter { entry in days.contains(where: { Calendar.current.isDate($0, inSameDayAs: entry.createdAt) }) }
                    if recent.isEmpty {
                        Text("ما فيه نشاط مسجّل في هذه الفترة. أضيفي نشاطًا بعد ما تنجزينه، أو اتركي السجل فارغًا.")
                            .foregroundStyle(.secondary)
                    } else {
                        let totalMinutes = recent.reduce(0) { $0 + $1.minutes }
                        LabeledContent("إجمالي المدة المسجّلة", value: "\(totalMinutes) دقيقة")
                        LabeledContent("عدد الإدخالات", value: "\(recent.count)")
                    }
                    ForEach(days, id: \.self) { day in
                        let entries = activity.entries(on: day)
                        if entries.isEmpty {
                            LabeledContent(day.formatted(date: .abbreviated, time: .omitted), value: "لا سجل")
                                .foregroundStyle(.secondary)
                        } else {
                            NavigationLink {
                                ActivityDayView(day: day, entries: entries, onDelete: activity.delete)
                            } label: {
                                LabeledContent(day.formatted(date: .abbreviated, time: .omitted), value: "\(entries.reduce(0) { $0 + $1.minutes }) د · \(entries.count) نشاط")
                            }
                        }
                    }
                }
                WeeklyHealthSection()
                Section("مصادر البيانات") {
                    Label("HealthKit: قراءة «صحتي» بإذن مستقل", systemImage: "heart.text.square")
                    Label("الأكل: إدخالات يدوية في فيت", systemImage: "fork.knife")
                    Label("النشاط: تسجيل يدوي محلي", systemImage: "figure.run")
                    if goal == 0 { Text("لم يُحدد هدف يومي بعد.").foregroundStyle(.secondary) }
                }
            }
            .navigationTitle("تقدّمي")
            .onAppear { activity.load() }
            .onChange(of: scenePhase) { phase in if phase == .active { activity.load() } }
            .sheet(isPresented: $addingActivity) { ActivityEditor { activity.add($0) } }
        }
    }
}

private struct ActivityDayView: View {
    let day: Date
    let entries: [ActivityEntry]
    let onDelete: (ActivityEntry) -> Void
    var body: some View {
        List {
            Section(day.formatted(date: .complete, time: .omitted)) {
                ForEach(entries) { entry in
                    VStack(alignment: .leading, spacing: 5) {
                        Label(entry.kind.title, systemImage: entry.kind.symbol)
                        Text("\(entry.minutes) دقيقة · \(entry.createdAt.formatted(date: .omitted, time: .shortened))")
                            .font(.footnote).foregroundStyle(.secondary)
                        if !entry.note.isEmpty { Text(entry.note).font(.footnote) }
                    }
                    .swipeActions {
                        Button("حذف", role: .destructive) { onDelete(entry) }
                    }
                }
            }
        }
        .navigationTitle("تفاصيل النشاط")
        .navigationBarTitleDisplayMode(.inline)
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
    var openTraining: () -> Void = {}
    var openFood: () -> Void = {}
    var openWorkspace: () -> Void = {}
    @EnvironmentObject private var training: FocusTrainingStore
    @StateObject private var model = StepsModel()

    private var trainingTitle: String {
        if training.state.run != nil { return "كمّلي تمرينك" }
        if let day = training.state.plan?.day(on: .now, through: training.state.approvedWeek ?? 0),
           training.state.steps(for: day, short: true) != nil { return "ابدئي بخمس دقائق" }
        return "افتحي تماريني"
    }

    var body: some View {
        NavigationStack {
            List {
                Section("نفس واجهة الويب") {
                    Button(action: openWorkspace) {
                        Label("افتحي واجهة فيت المشتركة", systemImage: "rectangle.on.rectangle")
                            .frame(minHeight: 44)
                    }.accessibilityIdentifier("openFitSharedWorkspace")
                    Text("تشتغل من داخل التطبيق بعرض الشاشة. سجلاتها منفصلة، و«صحتي» تظل متاحة من الشريط العلوي.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                Section("تمرينك التالي") {
                    Text("افتحي حصة اليوم أو كمّلي من المكان اللي وقفتي فيه.")
                        .font(.footnote).foregroundStyle(.secondary)
                    Button(trainingTitle, action: openTraining).buttonStyle(.borderedProminent)
                }
                Section("أكلك اليوم") {
                    Button("سجّلي وجبة أو راجعي المتبقي", action: openFood)
                }
                DailyHabitSection()
                Section("بيانات صحتي") {
                    NavigationLink("عرض فئات صحتي") { HealthDataView() }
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

private struct MealPlanEditor: View {
    struct Fields {
        var min = ""
        var max = ""
        var time = ""
        init(preference: MealPreference?) {
            if let minimum = preference?.minimum { min = String(minimum) }
            if let maximum = preference?.maximum { max = String(maximum) }
            time = preference?.time ?? ""
        }
        private func value(_ text: String) -> Int? {
            Int(text.compactMap { $0.wholeNumberValue.map(String.init) }.joined())
        }
        var valid: Bool {
            if min.isEmpty && max.isEmpty { return true }
            guard min.allSatisfy({ $0.isNumber }), max.allSatisfy({ $0.isNumber }),
                  let low = value(min), let high = value(max) else { return false }
            return 0 <= low && low <= high && high <= 100_000
        }
        var preference: MealPreference {
            .init(minimum: value(min), maximum: value(max), time: time.trimmingCharacters(in: .whitespacesAndNewlines))
        }
    }
    @Environment(\.dismiss) private var dismiss
    @State private var fields: [MealKind: Fields]
    let save: ([MealKind: MealPreference]) -> Void
    init(plan: [MealKind: MealPreference], save: @escaping ([MealKind: MealPreference]) -> Void) {
        _fields = State(initialValue: Dictionary(uniqueKeysWithValues: MealKind.allCases.map { ($0, Fields(preference: plan[$0])) }))
        self.save = save
    }
    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Text("اختاري وقت ونطاق كل وجبة بنفسك، أو اتركيها فاضية. نطاق السناك لكل سناك، مو مجموعها.")
                        .foregroundStyle(.secondary)
                }
                ForEach(MealKind.allCases) { kind in
                    Section(kind.title) {
                        TextField("الوقت، مثل ١ ظهرًا", text: field(kind, \.time))
                        TextField("أقل سعرات", text: field(kind, \.min)).keyboardType(.numberPad)
                        TextField("أعلى سعرات", text: field(kind, \.max)).keyboardType(.numberPad)
                        if fields[kind]?.valid == false {
                            Text("اكتبي رقمين، وخلي الأعلى يساوي الأقل أو يزيد عنه.").foregroundStyle(.secondary)
                        }
                    }
                }
            }
            .navigationTitle("خطتي للوجبات")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("إلغاء") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("حفظ") { save(fields.mapValues(\.preference)); dismiss() }
                        .disabled(!fields.values.allSatisfy(\.valid))
                }
            }
        }
    }
    private func field(_ kind: MealKind, _ path: WritableKeyPath<Fields, String>) -> Binding<String> {
        Binding(get: { fields[kind]?[keyPath: path] ?? "" },
                set: { fields[kind, default: .init(preference: nil)][keyPath: path] = $0 })
    }
}
