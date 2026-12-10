import PhotosUI
import SwiftUI
import Vision
import ImageIO

struct FoodLabelScan: View {
    @Environment(\.dismiss) private var dismiss
    @AppStorage("fit.food.scanLookupConsent") private var lookupConsent = false
    @State private var photo: PhotosPickerItem?
    @State private var lines: [String] = []
    @State private var code = ""
    @State private var candidate: BarcodeCatalog.Product?
    @State private var grams = ""
    @State private var busy = false
    @State private var message = ""
    @State private var confirmLookup = false
    var onUse: (String, Int?, String?, String?) -> Void

    var body: some View {
        NavigationStack {
            Form {
                Section("من صورة الملصق") {
                    PhotosPicker(selection: $photo, matching: .images) {
                        Label("اختاري صورة الملصق أو الباركود", systemImage: "photo")
                    }.disabled(busy)
                    Text("تُقرأ الصورة على الجهاز فقط. النص من الملصق وقد يحتاج تصحيح.")
                        .font(.footnote).foregroundStyle(.secondary)
                    if !lines.isEmpty {
                        Text(lines.joined(separator: "\n")).textSelection(.enabled)
                        Button("انقلي النص للمراجعة في نموذج التسجيل") {
                            onUse("", nil, lines.joined(separator: "\n"), BarcodeCatalog.gtin(code)); dismiss()
                        }
                    }
                }
                Section("بحث الباركود") {
                    TextField("الباركود", text: $code).keyboardType(.numberPad)
                        .onChange(of: code) { _ in candidate = nil; grams = "" }
                    Button("ابحثي عن المنتج") {
                        if lookupConsent { Task { await lookup() } }
                        else { confirmLookup = true }
                    }.disabled(busy || BarcodeCatalog.gtin(code) == nil)
                    Toggle("تذكّري إذن البحث بالباركود", isOn: $lookupConsent)
                    Text("إذا اخترتِ البحث، يطلع رقم الباركود فقط إلى Open Food Facts، بدون الصورة أو سجلك.")
                        .font(.footnote).foregroundStyle(.secondary)
                    if let candidate {
                        Text(candidate.title).font(.headline)
                        if let ingredients = candidate.ingredients, !ingredients.isEmpty { Text(ingredients).font(.subheadline) }
                        if let per100 = candidate.per100 {
                            LabeledContent("لكل ١٠٠ غ", value: "\(per100.formatted()) سعرة")
                            TextField("الكمية التي أكلتِها بالغرام", text: $grams).keyboardType(.numberPad)
                            if let estimate { LabeledContent("اقتراح للسجل", value: "\(estimate.formatted()) سعرة") }
                        } else {
                            Text("المصدر ما فيه سعرات لكل ١٠٠ غ. سجّلي الرقم من الملصق.")
                        }
                        Button("استخدمي في نموذج التسجيل") {
                            onUse(candidate.title, estimate, candidate.ingredients, BarcodeCatalog.gtin(code)); dismiss()
                        }
                        Text("النتيجة من قاعدة عامة وقد تختلف عن العبوة. راجعيها قبل حفظ الوجبة.")
                            .font(.footnote).foregroundStyle(.secondary)
                    }
                }
                if busy { ProgressView("جارٍ التحقق") }
                if !message.isEmpty { Text(message).foregroundStyle(.secondary) }
            }
            .navigationTitle("قراءة ملصق المنتج")
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("تم") { dismiss() } } }
            .task(id: photo) { if let photo { await scan(photo) } }
            .confirmationDialog("إرسال الباركود للبحث مرة واحدة؟", isPresented: $confirmLookup, titleVisibility: .visible) {
                Button("ابحثي بهذا الباركود") { Task { await lookup() } }
                Button("إلغاء", role: .cancel) {}
            }
        }
    }

    private var estimate: Int? {
        guard let amount = Int(BarcodeCatalog.digits(grams)), (1...5000).contains(amount),
              let energy = candidate?.per100 else { return nil }
        return Int(exactly: (energy * Double(amount) / 100).rounded())
    }

    @MainActor private func scan(_ item: PhotosPickerItem) async {
        busy = true; lines = []; candidate = nil; message = ""
        defer { busy = false }
        do {
            guard let data = try await item.loadTransferable(type: Data.self), data.count <= 24_000_000 else {
                message = "ما قدرنا نفتح الصورة. جرّبي صورة أصغر وأوضح."
                return
            }
            let result = try await Task.detached(priority: .userInitiated) { try Self.read(data) }.value
            guard !Task.isCancelled else { return }
            lines = result.lines
            if let detected = result.gtin { code = detected }
            if result.lines.isEmpty && result.gtin == nil { message = "ما لقينا نص أو باركود مقروء. جرّبي صورة أوضح أو سجّليه يدويًا." }
        } catch {
            if !Task.isCancelled { message = "تعذّرت قراءة الصورة. تقدرين تكتبين الباركود أو السعرات يدويًا." }
        }
    }

    private nonisolated static func read(_ data: Data) throws -> (lines: [String], gtin: String?) {
        let text = VNRecognizeTextRequest()
        text.recognitionLevel = .accurate
        let supported = (try? text.supportedRecognitionLanguages()) ?? []
        let preferred = ["ar-SA", "ar", "en-US"].filter { supported.contains($0) }
        if !preferred.isEmpty { text.recognitionLanguages = preferred }
        text.usesLanguageCorrection = false
        let codes = VNDetectBarcodesRequest()
        let source = CGImageSourceCreateWithData(data as CFData, nil)
        let properties = source.flatMap { CGImageSourceCopyPropertiesAtIndex($0, 0, nil) } as? [CFString: Any]
        let orientation = (properties?[kCGImagePropertyOrientation] as? UInt32).flatMap(CGImagePropertyOrientation.init(rawValue:)) ?? .up
        try VNImageRequestHandler(data: data, orientation: orientation).perform([text, codes])
        let lines = (text.results ?? []).prefix(70).compactMap { $0.topCandidates(1).first?.string }
        let gtin = (codes.results ?? []).compactMap { $0.payloadStringValue.flatMap(BarcodeCatalog.gtin) }.first
        return (lines, gtin)
    }

    @MainActor private func lookup() async {
        guard !busy, let gtin = BarcodeCatalog.gtin(code) else { return }
        busy = true; candidate = nil; message = ""; defer { busy = false }
        do {
            let result = try await BarcodeCatalog.get(gtin)
            guard BarcodeCatalog.gtin(code) == gtin else { return }
            candidate = result
            if candidate == nil { message = "ما لقينا هذا الباركود. سجّلي المنتج من الملصق بدل ما نخمن." }
        } catch { message = "تعذّر الاتصال بالمصدر. تقدرين تسجلين المنتج يدويًا." }
    }
}
