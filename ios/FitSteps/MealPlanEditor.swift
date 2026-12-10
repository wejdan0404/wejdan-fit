import SwiftUI

struct MealPreference: Codable {
    var minimum: Int?
    var maximum: Int?
    var time: String = ""
}
