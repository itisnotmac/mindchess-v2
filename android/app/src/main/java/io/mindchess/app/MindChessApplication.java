package io.mindchess.app;

import android.app.Application;
import com.google.android.gms.games.PlayGamesSdk;

/**
 * Initializes the Play Games Services v2 SDK. v2 signs the player in
 * automatically (and silently) when the app starts; nothing here blocks
 * launch, and the app works fully without Play Games.
 */
public class MindChessApplication extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        PlayGamesSdk.initialize(this);
    }
}
