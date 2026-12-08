// swift-tools-version: 6.0
import PackageDescription
import AppleProductTypes

let package = Package(
    name: "Tandem Private",
    platforms: [.iOS("26.0")],
    products: [.iOSApplication(name: "Tandem Private", targets: ["App"],
        bundleIdentifier: "app.tandem.private-interpreter", teamIdentifier: "",
        displayVersion: "0.1", bundleVersion: "1", appIcon: .placeholder(icon: .heart),
        accentColor: .presetColor(.blue), supportedDeviceFamilies: [.phone, .pad],
        supportedInterfaceOrientations: [.portrait],
        capabilities: [.microphone(purposeString: "Capture speech for private interpretation."),
                       .speechRecognition(purposeString: "Transcribe speech on this device.")])],
    targets: [.executableTarget(name: "App", path: ".", resources: [.process("Resources")])],
    swiftLanguageModes: [.v5]
)
