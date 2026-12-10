import SwiftUI
import UniformTypeIdentifiers

@MainActor
final class FocusTrainingStore: ObservableObject {
    @Published private(set) var state: FocusState
    @Published private(set) var canWrite = true
    private let key = "fit.focus-training.v1"
    private let defaults: UserDefaults

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        if let data = defaults.data(forKey: key) {
            if let restored = try? JSONDecoder().decode(FocusState.self, from: data) { state = restored }
            else { state = .init(); canWrite = false }
        } else { state = .init() }
    }

    private func change(_ mutation: (inout FocusState) -> Void) {
        guard canWrite else { return }
        var next = state
        mutation(&next)
        guard let data = try? JSONEncoder().encode(next) else { return }
        defaults.set(data, forKey: key)
        state = next
    }

    func start(_ day: FocusDay, short: Bool, practice: Bool, trial: (slot: String, move: String)?) {
        guard state.run == nil, let steps = state.steps(for: day, short: short, trial: trial) else { return }
        change { $0.run = .init(id: UUID(), title: day.title, steps: steps, practice: practice) }
    }

    func pauseOrResume() { change { $0.run?.togglePause(at: .now) } }
    func pauseIfNeeded() {
        if let run = state.run, !run.paused, !run.didFinish { pauseOrResume() }
    }
    func completeSet() { change { $0.run?.completeSet(at: .now) } }
    func finish() { change { $0.finish(at: .now) } }
    func stop() { change { $0.run = nil } }
    func adopt(_ id: String?, for slot: FocusSlot) { change { $0.adopt(id, for: slot) } }

    func draft(_ url: URL) throws -> FocusPlan {
        guard url.startAccessingSecurityScopedResource() else { throw ReadError.invalid }
        defer { url.stopAccessingSecurityScopedResource() }
        guard let size = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize, size <= 2_000_000 else { throw ReadError.invalid }
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601
        let plan = try decoder.decode(FocusPlan.self, from: Data(contentsOf: url))
        guard plan.valid else { throw ReadError.invalid }
        return plan
    }

    func install(_ plan: FocusPlan) {
        guard plan.valid, state.run == nil else { return }
        change { $0.plan = plan; $0.substitutions = [:]; $0.approvedWeek = nil }
    }

    func confirmNextPhase(on date: Date) {
        guard state.run == nil, let week = state.plan?.nextPhase(on: date, after: state.approvedWeek ?? 0) else { return }
        change { $0.approvedWeek = week }
    }

    private enum ReadError: Error { case invalid }
}

struct WorkoutLandingView: View {
    @EnvironmentObject private var store: FocusTrainingStore
    @Environment(\.scenePhase) private var scenePhase
    @State private var showingFile = false
    @State private var draft: FocusPlan?
    @State private var showConfirm = false
    @State private var failed = false
    @State private var selected: FocusSlot?
    @State private var trial: (slot: String, move: String)?
    @State private var showPractice = false
    @State private var showStop = false
    @State private var confirmPhase = false
    @State private var finished = false
    @AppStorage("fit.workout.warmupRitual") private var ritual = ""
    @State private var today = Date()

    var body: some View {
        NavigationStack {
            List {
                if !store.canWrite {
                    Text("تعذّر فتح سجل التمرين. ما غيّرنا السجل الموجود.")
                } else if let run = store.state.run {
                    active(run)
                } else if showPractice {
                    dayContent(FocusState.practiceDay(weekday: Calendar.current.component(.weekday, from: today)), practice: true)
                    Button("الخروج من تجربة الواجهة") { trial = nil; showPractice = false }
                } else {
                    if finished {
                        Label("يعطيك العافية! انحفظت حصتك.", systemImage: "checkmark.circle")
                            .accessibilityAddTraits(.isHeader)
                    }
                    if let day = store.state.plan?.day(on: today, through: store.state.approvedWeek ?? 0) {
                        dayContent(day, practice: false)
                    } else {
                        Section("تمرين اليوم") {
                            Text(store.state.plan == nil ? "ما فيه خطة معتمدة على الجهاز بعد." : "ما فيه حصة مجدولة اليوم.")
                            if store.state.plan == nil {
                                Text("تقدرين تجربين الأزرار الآن بدون أداء أي حركة أو تسجيل حصة.")
                                    .font(.footnote).foregroundStyle(.secondary)
                                Button("جرّبي واجهة التمرين") { showPractice = true }
                            }
                        }
                    }
                    Section("الإعداد") {
                        TextField("شي تحبينه مع البداية (اختياري)", text: $ritual)
                        if store.state.plan?.nextPhase(on: today, after: store.state.approvedWeek ?? 0) != nil {
                            Button("راجعي تحديث حصة اليوم") { confirmPhase = true }
                        }
                        Button(store.state.plan == nil ? "استيراد خطة معتمدة" : "استبدال الخطة المعتمدة") { showingFile = true }
                    }
                    if !store.state.history.isEmpty {
                        Section("حصصك الأخيرة") {
                            ForEach(Array(store.state.history.suffix(7).reversed())) { record in
                                LabeledContent(record.title, value: record.date.formatted(date: .abbreviated, time: .omitted))
                            }
                        }
                    }
                }
            }
            .navigationTitle("تماريني")
            .onAppear { today = .now }
            .onDisappear { store.pauseIfNeeded() }
            .onChange(of: scenePhase) { phase in
                if phase == .active { today = .now }
                else { store.pauseIfNeeded() }
            }
            .fileImporter(isPresented: $showingFile, allowedContentTypes: [.json]) { result in
                do { draft = try store.draft(result.get()); showConfirm = true }
                catch { failed = true }
            }
            .alert("ملف الخطة غير مكتمل", isPresented: $failed) {
                Button("تم", role: .cancel) {}
            } message: { Text("راجعي صيغة الملف وتفاصيل التمارين الخمسة والإحماء والاستطالة قبل الاستيراد. ما غيّرنا خطتك الحالية.") }
            .confirmationDialog("اعتماد الخطة على هذا الجهاز", isPresented: $showConfirm, titleVisibility: .visible) {
                Button("أعتمد هذه الخطة") {
                    if let draft { store.install(draft); trial = nil; finished = false }
                    draft = nil
                }
                Button("إلغاء", role: .cancel) { draft = nil }
            } message: { Text("اعتمدي فقط البرنامج اللي راجعتيه مع مختصك. الاستبدال يبدأ بالخيارات الأصلية للخطة الجديدة، وسجل حصصك السابقة يبقى.") }
            .confirmationDialog("تحديث برنامج حصصك القادمة", isPresented: $confirmPhase, titleVisibility: .visible) {
                Button("أعتمد التحديث بعد المراجعة") { store.confirmNextPhase(on: today); trial = nil }
                Button("أكمّل على الحالي", role: .cancel) {}
            } message: { Text("لا تنتقلين لمجرد مرور الوقت. اعتمدي التعديل فقط بعد مراجعة جاهزيتك والجرعات مع مختصك.") }
            .confirmationDialog("إنهاء الحصة بدون تسجيل؟", isPresented: $showStop, titleVisibility: .visible) {
                Button("إنهاء الحصة", role: .destructive) { store.stop(); trial = nil }
                Button("خليها محفوظة للاستئناف") { store.pauseIfNeeded() }
                Button("إلغاء", role: .cancel) {}
            } message: { Text("تقدرين توقفين في أي لحظة. إذا الحركة سببت لك ألم، لا تكمّلينها.") }
            .sheet(item: $selected) { slot in
                movementSheet(slot, practice: showPractice)
            }
        }
    }

    @ViewBuilder private func dayContent(_ day: FocusDay, practice: Bool) -> some View {
        let short = store.state.steps(for: day, short: true, trial: trial)
        let full = store.state.steps(for: day, short: false, trial: trial)
        Section {
            if practice { Text("تجربة للأزرار فقط · بدون أداء تمارين").foregroundStyle(.secondary) }
            if trial != nil { Text("البديل لحصة اليوم فقط. جدولك ما يتغير.").font(.footnote) }
            if let short {
                Button(practice ? "جرّبي بداية الخمس دقائق" : "ابدئي بخمس دقائق") {
                    finished = false
                    store.start(day, short: true, practice: practice, trial: trial)
                    trial = nil
                }.buttonStyle(.borderedProminent)
                Text("تشمل الإحماء و\(short.count - 2) من التمارين والاستطالة.").font(.footnote).foregroundStyle(.secondary)
            }
            if let full {
                Button(short == nil ? "ابدئي الحصة الكاملة" : "الحصة الكاملة · نحو \(Int(ceil(Double(full.reduce(0) { $0 + $1.move.duration }) / 60))) د") {
                    finished = false
                    store.start(day, short: false, practice: practice, trial: trial)
                    trial = nil
                }
                if short == nil { Text("هذي الحصة ما لها نسخة خمس دقائق بدون اختصار المراحل.").font(.footnote).foregroundStyle(.secondary) }
            }
        } header: { Text(day.title) }
        Section("التمارين بالترتيب") {
            ForEach(Array(day.exercises.enumerated()), id: \.element.id) { index, slot in
                let move = (trial?.slot == slot.id ? slot.alternatives.first(where: { $0.id == trial?.move }) : nil) ?? store.state.selected(slot)
                Button { selected = slot } label: {
                    Label("\(index + 1). \(move.name)", systemImage: "info.circle")
                        .frame(minHeight: 44, alignment: .leading)
                }
            }
        }
    }

    @ViewBuilder private func active(_ run: FocusRun) -> some View {
        if let step = run.current {
            Section {
                if run.practice { Label("تجربة واجهة فقط", systemImage: "sparkles").font(.footnote) }
                Text(step.move.name).font(.title2.weight(.semibold)).accessibilityAddTraits(.isHeader)
                movementInfo(step.move)
                if step.kind == .warmup && !ritual.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    Label(ritual, systemImage: "headphones").font(.footnote).foregroundStyle(.secondary)
                }
                if let previous = store.state.history.reversed().lazy.flatMap(\.exercises).first(where: { $0.id == step.move.id }), step.kind == .exercise {
                    Text("آخر مرة: \(previous.sets) جولات · \(previous.dose)").font(.footnote).foregroundStyle(.secondary)
                }
                TimelineView(.periodic(from: .now, by: 1)) { context in
                    let rest = Int(ceil(run.remaining(at: context.date)))
                    if run.paused {
                        Button("استأنفي من هنا") { store.pauseOrResume() }.buttonStyle(.borderedProminent)
                    } else if rest > 0 {
                        Text("راحة · \(rest) ث").font(.title3.monospacedDigit())
                    } else {
                        Button(step.kind == .exercise ? "خلصت الجولة" : "تمت هالخطوة") { store.completeSet() }
                            .buttonStyle(.borderedProminent)
                    }
                }
            } header: {
                Text("\(stageName(step.kind)) · \(run.index + 1) من \(run.steps.count) · الجولة \(run.setsDone + 1) من \(step.move.sets)")
            }
            Section {
                if !run.paused { Button("وقفة مؤقتة") { store.pauseOrResume() } }
                Button("إيقاف الحصة") { showStop = true }
            }
        } else if run.didFinish {
            Section {
                Text(run.practice ? "جربتِ المسار كامل. ما انضاف شيء إلى سجلك." : "خلصتِ الإحماء والتمارين والاستطالة.")
                Button(run.practice ? "إنهاء التجربة" : "حفظ الحصة") {
                    store.finish(); finished = !run.practice; showPractice = false
                }.buttonStyle(.borderedProminent)
            }
        }
    }

    private func stageName(_ kind: FocusStep.Kind) -> String {
        switch kind {
        case .warmup: return "الإحماء"
        case .exercise: return "التمرين"
        case .cooldown: return "الاستطالة"
        }
    }

    @ViewBuilder private func movementInfo(_ move: FocusDose) -> some View {
        Text(move.english).font(.subheadline).foregroundStyle(.secondary)
        Text(move.instruction)
        LabeledContent("الأدوات", value: move.equipment)
        LabeledContent("الجولات", value: "\(move.sets)")
        LabeledContent("لكل جولة", value: move.dose)
        if move.sets > 1 { LabeledContent("الراحة", value: "\(move.restSeconds) ث") }
        if let video = move.video {
            Link(destination: video) { Label("فتح المقطع", systemImage: "play.rectangle") }
        } else {
            Text("ما فيه مقطع مرفق لهذي الخطوة.").font(.footnote).foregroundStyle(.secondary)
        }
    }

    private func movementSheet(_ slot: FocusSlot, practice: Bool) -> some View {
        let move = (trial?.slot == slot.id ? slot.alternatives.first { $0.id == trial?.move } : nil) ?? store.state.selected(slot)
        return NavigationStack {
            List {
                Section { movementInfo(move) }
                if !slot.alternatives.isEmpty {
                    Section("البدائل") {
                        ForEach(slot.alternatives) { alternative in
                            DisclosureGroup(alternative.name) {
                                movementInfo(alternative)
                                Button("جرّبيه اليوم فقط") {
                                    trial = (slot.id, alternative.id); selected = nil
                                }
                                if !practice {
                                    Button("اعتمديه للحصص القادمة") {
                                        store.adopt(alternative.id, for: slot); trial = nil; selected = nil
                                    }
                                }
                            }
                        }
                        if !practice && store.state.selected(slot).id != slot.primary.id {
                            Button("الرجوع للتمرين الأصلي") { store.adopt(nil, for: slot); trial = nil }
                        }
                        if trial?.slot == slot.id { Button("إلغاء بديل اليوم") { trial = nil } }
                    }
                }
            }
            .navigationTitle(move.name)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("تم") { selected = nil } } }
        }
    }
}
