import SwiftUI
import HealthKit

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
                                    .fill(point.value == nil ? Color.secondary.opacity(0.35) : Color.accentColor)
                                    .frame(height: point.value == nil ? 0 : max(3, 58 * CGFloat((point.value ?? 0) / maxValue)))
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
            if points == nil || failed { Button("اختيار الإذن وقراءة \(title)", action: read) }
            else { Button("تحديث \(title)", action: refresh) }
        }
        .padding(.vertical, 4)
    }
}


struct WeeklyHealthSection: View {
    @StateObject private var model = WeeklyProgressModel()
    var body: some View {
        Section("صحتي خلال ٧ أيام") {
            Text("قراءات من صحتي فقط، منفصلة عن نشاط فيت اليدوي. الشرطة تعني لا توجد قراءة ظاهرة.")
                .font(.footnote).foregroundStyle(.secondary)
            WeeklyBars(title: "الخطوات", unit: "خطوة", points: model.steps, refreshedAt: model.stepsAt,
                       failed: model.failed.contains("steps"),
                       read: { Task { await model.readQuantity("StepCount", key: "steps", request: true) } },
                       refresh: { Task { await model.readQuantity("StepCount", key: "steps", request: false) } })
            WeeklyBars(title: "دقائق التمرين", unit: "د", points: model.activity, refreshedAt: model.activityAt,
                       failed: model.failed.contains("activity"),
                       read: { Task { await model.readQuantity("AppleExerciseTime", key: "activity", request: true) } },
                       refresh: { Task { await model.readQuantity("AppleExerciseTime", key: "activity", request: false) } })
            WeeklyBars(title: "النوم لكل يوم تقويمي", unit: "س", points: model.sleep, refreshedAt: model.sleepAt,
                       failed: model.failed.contains("sleep"), read: { Task { await model.readSleep(request: true) } },
                       refresh: { Task { await model.readSleep(request: false) } })
        }.disabled(model.busy)
    }
}
