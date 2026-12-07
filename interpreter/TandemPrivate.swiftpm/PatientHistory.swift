import Foundation
import NaturalLanguage

struct HistoryEntry: Identifiable {
    let id: String
    let label: String
    let vector: [Double]?
}

struct PatientHistory {
    let record: [String: Any]
    let language: String
    let entries: [HistoryEntry]
    private let embedding: NLEmbedding?

    init(data: Data) throws {
        guard let record = try JSONSerialization.jsonObject(with: data) as? [String: Any],
              let language = (record["recordLanguage"] as? String) ??
                ((record["patient"] as? [String: Any])?["recordLanguage"] as? String),
              ["es", "en"].contains(language) else { throw CocoaError(.fileReadCorruptFile) }
        self.record = record
        self.language = language
        let model = NLEmbedding.sentenceEmbedding(for: NLLanguage(rawValue: language))
        embedding = model
        var result: [HistoryEntry] = []
        for (section, field) in [("conditions","name"), ("medications","name"), ("allergies","substance"), ("documents","title"), ("labs","name")] {
            for row in record[section] as? [[String: Any]] ?? [] {
                guard let id = row["id"] as? String, let name = row[field] as? String else { continue }
                result.append(HistoryEntry(id: id, label: name, vector: model?.vector(for: name)))
            }
        }
        entries = result
    }

    func related(to text: String) -> [HistoryEntry] {
        let query = embedding?.vector(for: text)
        return entries.compactMap { entry -> (HistoryEntry, Double)? in
            let words = text.lowercased().components(separatedBy: CharacterSet.alphanumerics.inverted).filter { !$0.isEmpty }
            let label = entry.label.lowercased().components(separatedBy: CharacterSet.alphanumerics.inverted).filter { !$0.isEmpty }
            let exact = !label.isEmpty && (" " + words.joined(separator: " ") + " ").contains(" " + label.joined(separator: " ") + " ")
            if exact { return (entry, 1) }
            guard let query, let vec = entry.vector, query.count == vec.count else { return nil }
            let dot = zip(query, vec).reduce(0.0) { $0 + $1.0 * $1.1 }
            let norm = sqrt(query.reduce(0.0) { $0 + $1 * $1 } * vec.reduce(0.0) { $0 + $1 * $1 })
            guard norm > 0, dot / norm >= 0.75 else { return nil }
            return (entry, dot / norm)
        }.sorted { $0.1 > $1.1 }.prefix(3).map { $0.0 }
    }
}
