import Foundation

/// Run alongside the app's PatientHistory.swift and RecordCheck.swift on a Mac with JavaScriptCore.
@main
struct NativeEvaluation {
    struct Case: Decodable {
        let id: String
        let text: String
        let speaker: String?
        let lang: String
        let alerts: [String]
        let relevant: [String]?
    }

    static func main() throws {
        let input = try Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1]))
        guard let json = try JSONSerialization.jsonObject(with: input) as? [String: Any],
              let source = json["record"], let lines = json["cases"] else { throw CocoaError(.fileReadCorruptFile) }
        let history = try PatientHistory(data: JSONSerialization.data(withJSONObject: source))
        let cases = try JSONDecoder().decode([Case].self, from: JSONSerialization.data(withJSONObject: lines))
        let start = ProcessInfo.processInfo.systemUptime
        let checker = try RecordCheck(bundle: URL(fileURLWithPath: "TandemPrivate.swiftpm/Resources/context.cjs"))
        let load = ProcessInfo.processInfo.systemUptime - start
        var durations: [Double] = []
        var failures: [String] = []
        for line in cases {
            let before = ProcessInfo.processInfo.systemUptime
            let cards = try checker.evaluate(history: history, text: line.text, speaker: line.speaker ?? "clinician", doctorLang: line.lang)
            durations.append((ProcessInfo.processInfo.systemUptime - before) * 1000)
            let alerts = Set(cards.filter { $0.level == "alert" }.map(\.id))
            let relevant = Set(cards.filter { $0.level == "relevant" }.map(\.id))
            if alerts != Set(line.alerts) || line.relevant.map({ relevant != Set($0) }) == true { failures.append(line.id) }
        }
        durations.sort()
        let report: [String: Any] = ["count": cases.count, "passed": cases.count - failures.count, "failures": failures,
                                     "loadMs": load * 1000, "medianMs": durations[durations.count/2],
                                     "p95Ms": durations[Int(ceil(Double(durations.count)*0.95))-1]]
        print(String(decoding: try JSONSerialization.data(withJSONObject: report, options: [.prettyPrinted, .sortedKeys]), as: UTF8.self))
    }
}
