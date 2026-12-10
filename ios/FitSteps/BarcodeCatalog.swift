import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

enum BarcodeCatalog {
    struct Product: Decodable {
        private let product_name: String?
        private let product_name_ar: String?
        private let ingredients_text: String?
        private let ingredients_text_ar: String?
        private let nutriments: Nutriments?
        private struct Nutriments: Decodable {
            let energy: Double?
            enum CodingKeys: String, CodingKey { case energy = "energy-kcal_100g" }
            init(from decoder: Decoder) throws {
                let c = try decoder.container(keyedBy: CodingKeys.self)
                let value = (try? c.decode(Double.self, forKey: .energy))
                    ?? (try? c.decode(String.self, forKey: .energy)).flatMap { Double($0) }
                energy = value.flatMap { $0.isFinite && (0...1000).contains($0) ? $0 : nil }
            }
        }
        var title: String { [product_name_ar, product_name].compactMap { $0 }.first { !$0.isEmpty } ?? "" }
        var ingredients: String? { [ingredients_text_ar, ingredients_text].compactMap { $0 }.first { !$0.isEmpty } }
        var per100: Double? { nutriments?.energy }
    }

    static func digits(_ raw: String) -> String {
        raw.trimmingCharacters(in: .whitespacesAndNewlines).map { digit in
            guard let n = digit.wholeNumberValue, (0...9).contains(n) else { return String(digit) }
            return String(n)
        }.joined()
    }
    static func gtin(_ raw: String) -> String? {
        let clean = digits(raw)
        guard [8, 12, 13, 14].contains(clean.count), clean.allSatisfy({ $0.isASCII && $0.isNumber }) else { return nil }
        let values = clean.compactMap(\.wholeNumberValue)
        let weighted = values.dropLast().reversed().enumerated().reduce(0) { $0 + $1.element * ($1.offset.isMultiple(of: 2) ? 3 : 1) }
        return (10 - weighted % 10) % 10 == values.last ? clean : nil
    }

    private struct Envelope: Decodable {
        let status: Int?
        let product: Product?
    }
    static func decode(_ data: Data) throws -> Product? {
        let envelope = try JSONDecoder().decode(Envelope.self, from: data)
        return envelope.status == 1 ? envelope.product : nil
    }
    static func get(_ code: String) async throws -> Product? {
        guard let clean = gtin(code),
              var components = URLComponents(string: "https://world.openfoodfacts.org/api/v2/product/" + clean) else { return nil }
        components.queryItems = [.init(name: "fields", value: "product_name,product_name_ar,ingredients_text,ingredients_text_ar,nutriments")]
        guard let url = components.url else { return nil }
        let session = URLSession(configuration: .ephemeral)
        defer { session.finishTasksAndInvalidate() }
        var request = URLRequest(url: url, timeoutInterval: 12)
        request.setValue("WejdanFit/0.3.2 (https://github.com/wejdan0404/wejdan-fit)", forHTTPHeaderField: "User-Agent")
        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw URLError(.badServerResponse) }
        if http.statusCode == 404 { return nil }
        guard (200..<300).contains(http.statusCode), data.count <= 1_000_000 else { throw URLError(.badServerResponse) }
        return try decode(data)
    }
}
