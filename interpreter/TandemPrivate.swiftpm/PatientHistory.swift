import Foundation

/// One immutable snapshot per import also identifies the native engine's retrieval cache.
final class PatientHistory {
    let record: [String: Any]
    let count: Int

    init(data: Data) throws {
        guard var record = try JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            throw CocoaError(.fileReadCorruptFile)
        }
        var patient = record["patient"] as? [String: Any] ?? [:]
        guard let language = (patient["recordLanguage"] ?? record["recordLanguage"]) as? String,
              ["en", "es"].contains(language) else { throw CocoaError(.fileReadCorruptFile) }
        patient["recordLanguage"] = language
        patient["homeCountry"] = patient["homeCountry"] ?? record["home"]
        record["patient"] = patient
        var ids = Set<String>()
        for section in ["allergies", "medications", "conditions", "labs", "documents"] {
            guard let value = record[section] else { continue }
            guard let rows = value as? [[String: Any]] else { throw CocoaError(.fileReadCorruptFile) }
            for row in rows {
                guard let id = row["id"] as? String, !id.isEmpty, ids.insert(id).inserted else {
                    throw CocoaError(.fileReadCorruptFile)
                }
            }
        }
        self.record = record
        count = ids.count
    }
}
