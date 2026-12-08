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

    private weak var currentHistory: PatientHistory?
    private var recordValue: JSValue?

    init(bundle: URL) throws {
        guard let context = JSContext() else { throw CocoaError(.coderInvalidValue) }
        self.context = context
        context.evaluateScript(try String(contentsOf: bundle, encoding: .utf8))
        guard context.exception == nil,
              let check = context.objectForKeyedSubscript("TandemContext")?.objectForKeyedSubscript("checkPrivateContext"),
              !check.isUndefined else { throw CocoaError(.coderInvalidValue) }
        self.check = check
    }

    func evaluate(history: PatientHistory, text: String, speaker: String, doctorLang: String = "en") throws -> [RecordCard] {
        context.exception = nil
        if currentHistory !== history {
            recordValue = JSValue(object: history.record, in: context)
            currentHistory = history
        }
        guard let recordValue else { throw CocoaError(.coderInvalidValue) }
        let input: [String: Any] = ["record": recordValue, "text": text, "speaker": speaker, "local": "US", "doctorLang": doctorLang]
        let value = check.call(withArguments: [input])
        guard context.exception == nil, let items = value?.objectForKeyedSubscript("items")?.toArray() else {
            throw CocoaError(.coderReadCorrupt)
        }
        return try JSONDecoder().decode([RecordCard].self, from: JSONSerialization.data(withJSONObject: items))
    }
}
