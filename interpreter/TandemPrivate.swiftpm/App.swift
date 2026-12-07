import SwiftUI
import Translation
import Speech
import AVFoundation
import UniformTypeIdentifiers

@main
struct TandemPrivate: App {
    var body: some Scene { WindowGroup { Interpreter() } }
}

@MainActor
private final class Microphone: ObservableObject {
    @Published var text = ""
    @Published var error = ""
    @Published var busy = false
    @Published var recording = false
    private let engine = AVAudioEngine()
    private var task: SFSpeechRecognitionTask?
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var generation = UUID()

    func start(locale: String) async {
        guard !busy else { return }
        busy = true
        error = ""
        let token = UUID()
        generation = token
        let permission = await withCheckedContinuation { continuation in
            SFSpeechRecognizer.requestAuthorization { continuation.resume(returning: $0) }
        }
        guard token == generation else { return }
        guard permission == .authorized, await AVAudioApplication.requestRecordPermission(),
              let recognizer = SFSpeechRecognizer(locale: Locale(identifier: locale)),
              recognizer.isAvailable, recognizer.supportsOnDeviceRecognition else {
            error = "On-device recognition needs microphone permission and a supported speech language."
            busy = false
            return
        }
        guard token == generation else { return }
        do {
            let audio = AVAudioSession.sharedInstance()
            try audio.setCategory(.playAndRecord, mode: .measurement, options: [.defaultToSpeaker])
            try audio.setActive(true)
            let input = engine.inputNode
            let format = input.outputFormat(forBus: 0)
            guard format.sampleRate > 0, format.channelCount > 0 else {
                throw NSError(domain: "Microphone", code: 1, userInfo: [NSLocalizedDescriptionKey: "Microphone unavailable."])
            }
            let req = SFSpeechAudioBufferRecognitionRequest()
            req.requiresOnDeviceRecognition = true
            req.shouldReportPartialResults = true
            request = req
            input.installTap(onBus: 0, bufferSize: 1024, format: format) { buffer, _ in req.append(buffer) }
            recording = true
            try engine.start()
            text = ""
            task = recognizer.recognitionTask(with: req) { result, failure in
                Task { @MainActor in
                    guard self.generation == token else { return }
                    if let result { self.text = result.bestTranscription.formattedString }
                    if let failure { self.error = failure.localizedDescription }
                    if failure != nil || result?.isFinal == true { self.cancel() }
                }
            }
        } catch {
            self.error = error.localizedDescription
            cancel()
        }
    }

    func stopRecording() {
        if recording {
            engine.stop()
            engine.inputNode.removeTap(onBus: 0)
            recording = false
            request?.endAudio()
        }
    }
    func cancel() {
        generation = UUID()
        stopRecording()
        task?.cancel()
        task = nil
        request = nil
        busy = false
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
}

private struct Interpreter: View {
    @StateObject private var mic = Microphone()
    @State private var spanish = true
    @State private var translation = ""
    @State private var history: PatientHistory?
    @State private var related: [HistoryEntry] = []
    @State private var cards: [RecordCard] = []
    @State private var checker: RecordCheck?
    @State private var importing = false
    @State private var status = ""
    @State private var working = false
    @State private var voice = AVSpeechSynthesizer()
    var body: some View {
        NavigationStack {
            Form {
                Picker("Speaker", selection: $spanish) {
                    Text("Español → English").tag(true)
                    Text("English → Español").tag(false)
                }.disabled(mic.busy || working)
                Section("Original") {
                    TextEditor(text: $mic.text).frame(minHeight: 80).disabled(mic.busy || working)
                    Button(mic.recording ? "Finish recording" : "Record") {
                        if mic.recording { mic.stopRecording() }
                        else {
                            voice.stopSpeaking(at: .immediate)
                            Task { await mic.start(locale: spanish ? "es-MX" : "en-US") }
                        }
                    }.disabled(working || (mic.busy && !mic.recording))
                    Button("Translate on iPhone") { Task { await translate() } }
                        .disabled(mic.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || mic.busy || working)
                }
                Section("Patient history") {
                    Button("Open patient record") { importing = true }.disabled(working)
                    if let history { Text("\(history.entries.count) record entries loaded") }
                    ForEach(cards) { card in
                        VStack(alignment: .leading) {
                            Text(card.title).bold()
                            Text(card.detail)
                            Text(card.why).font(.caption)
                        }
                    }
                    ForEach(related.filter { entry in !cards.contains { $0.id == entry.id } }) { Text($0.label) }
                }
                if !mic.error.isEmpty { Text(mic.error) }
                if !status.isEmpty { Text(status) }
                if !translation.isEmpty {
                    Section("Translation") {
                        Text(translation)
                        Button("Read aloud") {
                            voice.stopSpeaking(at: .immediate)
                            let utterance = AVSpeechUtterance(string: translation)
                            utterance.voice = AVSpeechSynthesisVoice(language: spanish ? "en-US" : "es-MX")
                            voice.speak(utterance)
                        }
                    }
                }
            }.navigationTitle("Tandem Private")
            .fileImporter(isPresented: $importing, allowedContentTypes: [.json]) { result in
                do {
                    let url = try result.get()
                    let granted = url.startAccessingSecurityScopedResource()
                    defer { if granted { url.stopAccessingSecurityScopedResource() } }
                    history = try PatientHistory(data: Data(contentsOf: url))
                    cards = []
                    related = []
                } catch { status = error.localizedDescription }
            }
            .onChange(of: spanish) { translation = ""; status = ""; mic.text = "" }
            .onChange(of: mic.text) { cards = []; related = []; translation = ""; voice.stopSpeaking(at: .immediate) }
            .onDisappear { mic.cancel(); voice.stopSpeaking(at: .immediate) }
        }
    }

    @MainActor private func translate() async {
        guard !working else { return }
        working = true
        defer { working = false }
        let source = Locale.Language(identifier: spanish ? "es" : "en")
        let target = Locale.Language(identifier: spanish ? "en" : "es")
        translation = ""
        status = ""
        if let history {
            do {
                if checker == nil {
                    guard let url = Bundle.module.url(forResource: "context", withExtension: "js") else {
                        throw CocoaError(.fileNoSuchFile)
                    }
                    checker = try RecordCheck(bundle: url)
                }
                cards = try checker?.evaluate(record: history.record, text: mic.text, speaker: spanish ? "patient" : "clinician") ?? []
            } catch {
                status = "Record check unavailable."
            }
        }
        guard await LanguageAvailability().status(from: source, to: target) == .installed else {
            status = "Download English and Spanish in Apple Translate, then try again."
            return
        }
        do {
            let session = TranslationSession(installedSource: source, target: target)
            translation = try await session.translate(mic.text).targetText
            if let history {
                related = history.related(to: history.language == (spanish ? "es" : "en") ? mic.text : translation)
            }
        } catch { status = error.localizedDescription }
    }
}
