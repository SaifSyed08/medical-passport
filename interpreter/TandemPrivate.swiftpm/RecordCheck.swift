import Foundation
import JavaScriptCore

struct RecordCard: Decodable, Identifiable {
    let id: String
    let level: String
    let title: String
    let detail: String
    let why: String
}

final class RecordCheck {
    private let context: JSContext
    private let check: JSValue

    init(bundle: URL) throws {
        guard let context = JSContext() else { throw CocoaError(.coderInvalidValue) }
        self.context = context
        context.evaluateScript(try String(contentsOf: bundle, encoding: .utf8))
        guard context.exception == nil,
              let check = context.objectForKeyedSubscript("TandemContext")?.objectForKeyedSubscript("checkPrivateContext"),
              !check.isUndefined else { throw CocoaError(.coderInvalidValue) }
        self.check = check
    }

    func evaluate(record: [String: Any], text: String, speaker: String) throws -> [RecordCard] {
        context.exception = nil
        let input: [String: Any] = ["record": record, "text": text, "speaker": speaker, "local": "US", "doctorLang": "en"]
        let value = check.call(withArguments: [input])
        guard context.exception == nil, let items = value?.objectForKeyedSubscript("items")?.toArray() else {
            throw CocoaError(.coderReadCorrupt)
        }
        return try JSONDecoder().decode([RecordCard].self, from: JSONSerialization.data(withJSONObject: items))
    }
}
