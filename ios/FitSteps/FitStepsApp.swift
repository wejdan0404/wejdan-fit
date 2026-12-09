import SwiftUI
import HealthKit

@main
struct FitStepsApp: App {
    var body: some Scene {
        WindowGroup { StepsView().environment(\.layoutDirection, .rightToLeft) }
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
    @StateObject private var model = StepsModel()

    var body: some View {
        NavigationStack {
            List {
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
            .navigationTitle("فيت وجدان · الخطوات")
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
