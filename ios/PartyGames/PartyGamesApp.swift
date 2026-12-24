import SwiftUI

@main
struct PartyGamesApp: App {
    @Environment(\.scenePhase) private var scenePhase
    @StateObject private var server = GameServer()

    var body: some Scene {
        WindowGroup {
            Group {
                switch server.status {
                case .starting: ProgressView("Starting the games…")
                case .running: HostScreen(url: GameServer.address.appending(path: "host")).ignoresSafeArea()
                case .stopped: Text("The games have stopped. Close the app and open it again.").font(.title2)
                }
            }
            .persistentSystemOverlays(.hidden)
            .statusBarHidden()
            .onAppear {
                UIApplication.shared.isIdleTimerDisabled = true
                server.start()
                turnToLandscape()
            }
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .background { server.pause() }
            if phase == .active { server.check() }
        }
    }

    private func turnToLandscape() {
        for case let scene as UIWindowScene in UIApplication.shared.connectedScenes {
            scene.requestGeometryUpdate(.iOS(interfaceOrientations: .landscape))
        }
    }
}
