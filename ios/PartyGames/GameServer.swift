import UIKit

/// The Node server from the repository, running inside the app.
@MainActor
final class GameServer: ObservableObject {
    enum Status { case starting, running, stopped }

    // The server treats requests from 127.0.0.1 as the main screen.
    static let address = URL(string: "http://127.0.0.1:3000")!
    // The page shows its screensaver only when it is opened with #ipad.
    static let mainScreen = URL(string: "http://127.0.0.1:3000/host#ipad")!

    @Published private(set) var status = Status.starting
    private var started = false

    func start() {
        guard !started else { return }
        started = true
        guard let script = Bundle.main.url(forResource: "party-game", withExtension: "js", subdirectory: "server") else {
            status = .stopped
            return
        }
        setenv("NO_OPEN", "1", 1)
        NodeRunner.startScript(script.path)
        waitUntilItAnswers(seconds: 20)
    }

    /// iOS can close the server's socket while the app is in the background.
    func check() {
        if status == .running { waitUntilItAnswers(seconds: 5) }
    }

    /// iOS suspends the app soon after it leaves the screen, so this asks for time to finish the request.
    func pause() {
        guard status == .running else { return }
        var request = URLRequest(url: Self.address.appending(path: "host/pause"), timeoutInterval: 3)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = Data("{}".utf8)
        let task = UIApplication.shared.beginBackgroundTask()
        Task {
            _ = try? await URLSession.shared.data(for: request)
            UIApplication.shared.endBackgroundTask(task)
        }
    }

    private func waitUntilItAnswers(seconds: Double) {
        Task {
            let end = Date.now.addingTimeInterval(seconds)
            while Date.now < end {
                if await answers() { status = .running; return }
                try? await Task.sleep(for: .milliseconds(200))
            }
            status = .stopped
        }
    }

    private func answers() async -> Bool {
        let request = URLRequest(url: Self.address, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 2)
        guard let (_, response) = try? await URLSession.shared.data(for: request) else { return false }
        return (response as? HTTPURLResponse)?.statusCode == 200
    }
}
