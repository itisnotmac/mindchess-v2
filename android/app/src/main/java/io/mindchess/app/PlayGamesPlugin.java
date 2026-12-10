package io.mindchess.app;

import android.util.Log;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.games.GamesSignInClient;
import com.google.android.gms.games.PlayGames;
import com.google.android.gms.games.Player;
import com.google.android.gms.games.SnapshotsClient;
import com.google.android.gms.games.snapshot.Snapshot;
import com.google.android.gms.games.snapshot.SnapshotMetadataChange;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

/**
 * Capacitor bridge to Google Play Games Services v2.
 *
 * JS usage (see src/lib/playGames.js):
 *   const PlayGamesNative = registerPlugin('PlayGames');
 *   await PlayGamesNative.isAuthenticated();            // { authenticated }
 *   await PlayGamesNative.signIn();                     // { authenticated }
 *   await PlayGamesNative.getPlayerId();                // { playerId }
 *   await PlayGamesNative.loadSave({ name });           // { exists, data }
 *   await PlayGamesNative.writeSave({ name, data, description });
 *
 * Saved Games conflicts use RESOLUTION_POLICY_MOST_RECENTLY_MODIFIED; the JS
 * side additionally refuses to overwrite a cloud save that has more progress.
 */
@CapacitorPlugin(name = "PlayGames")
public class PlayGamesPlugin extends Plugin {

    private static final String TAG = "PlayGamesPlugin";
    private static final int MAX_SNAPSHOT_RESOLVE_RETRIES = 10;

    @PluginMethod
    public void isAuthenticated(PluginCall call) {
        GamesSignInClient client = PlayGames.getGamesSignInClient(getActivity());
        client.isAuthenticated().addOnCompleteListener(task -> {
            boolean ok = task.isSuccessful() && task.getResult().isAuthenticated();
            JSObject ret = new JSObject();
            ret.put("authenticated", ok);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void signIn(PluginCall call) {
        final GamesSignInClient client = PlayGames.getGamesSignInClient(getActivity());
        client.signIn().addOnCompleteListener(signInTask -> {
            // Re-check after the sign-in prompt so we report the real state.
            client.isAuthenticated().addOnCompleteListener(task -> {
                boolean ok = task.isSuccessful() && task.getResult().isAuthenticated();
                JSObject ret = new JSObject();
                ret.put("authenticated", ok);
                call.resolve(ret);
            });
        });
    }

    @PluginMethod
    public void getPlayerId(PluginCall call) {
        PlayGames.getPlayersClient(getActivity()).getCurrentPlayer().addOnCompleteListener(task -> {
            if (task.isSuccessful()) {
                Player player = task.getResult();
                JSObject ret = new JSObject();
                ret.put("playerId", player.getPlayerId());
                call.resolve(ret);
            } else {
                call.reject("Could not get the Play Games player.");
            }
        });
    }

    @PluginMethod
    public void loadSave(PluginCall call) {
        final String name = call.getString("name");
        if (name == null || name.isEmpty()) {
            call.reject("name is required");
            return;
        }
        // createIfNotFound = true so a missing save is just an empty snapshot. That lets us
        // tell "no save yet" (empty) apart from a real failure (reject) and never confuse them.
        openSnapshot(name, true, 0, new SnapshotCallback() {
            @Override
            public void onSnapshot(Snapshot snapshot) {
                if (snapshot == null) {
                    call.reject("Could not open the saved game.");
                    return;
                }
                try {
                    byte[] bytes = snapshot.getSnapshotContents().readFully();
                    JSObject ret = new JSObject();
                    boolean exists = bytes != null && bytes.length > 0;
                    ret.put("exists", exists);
                    if (exists) {
                        ret.put("data", new String(bytes, StandardCharsets.UTF_8));
                    }
                    // Reading only: release the handle without changing the save.
                    PlayGames.getSnapshotsClient(getActivity()).discardAndClose(snapshot);
                    call.resolve(ret);
                } catch (IOException e) {
                    Log.e(TAG, "Error reading snapshot", e);
                    PlayGames.getSnapshotsClient(getActivity()).discardAndClose(snapshot);
                    call.reject("Could not read the saved game.");
                }
            }

            @Override
            public void onError(Exception e) {
                call.reject("Could not open the saved game.");
            }
        });
    }

    @PluginMethod
    public void writeSave(PluginCall call) {
        final String name = call.getString("name");
        final String data = call.getString("data");
        final String description = call.getString("description", "mindChess progress");
        if (name == null || name.isEmpty() || data == null) {
            call.reject("name and data are required");
            return;
        }
        openSnapshot(name, true, 0, new SnapshotCallback() {
            @Override
            public void onSnapshot(Snapshot snapshot) {
                if (snapshot == null) {
                    call.reject("Could not create the saved game.");
                    return;
                }
                snapshot.getSnapshotContents().writeBytes(data.getBytes(StandardCharsets.UTF_8));
                SnapshotMetadataChange change = new SnapshotMetadataChange.Builder()
                    .setDescription(description)
                    .build();
                PlayGames.getSnapshotsClient(getActivity())
                    .commitAndClose(snapshot, change)
                    .addOnSuccessListener(metadata -> call.resolve())
                    .addOnFailureListener(e -> {
                        Log.e(TAG, "Error committing snapshot", e);
                        call.reject("Could not write the saved game.");
                    });
            }

            @Override
            public void onError(Exception e) {
                call.reject("Could not open the saved game.");
            }
        });
    }

    private interface SnapshotCallback {
        void onSnapshot(Snapshot snapshot);
        void onError(Exception e);
    }

    /** Opens a snapshot, resolving conflicts (bounded retries) per Google's guidance. */
    private void openSnapshot(final String name, final boolean createIfNotFound,
                              final int attempt, final SnapshotCallback cb) {
        final SnapshotsClient client = PlayGames.getSnapshotsClient(getActivity());
        client.open(name, createIfNotFound, SnapshotsClient.RESOLUTION_POLICY_MOST_RECENTLY_MODIFIED)
            .addOnSuccessListener(result -> handleOpenResult(client, result, attempt, cb))
            .addOnFailureListener(e -> {
                Log.e(TAG, "Error while opening snapshot", e);
                cb.onError(e);
            });
    }

    private void handleOpenResult(final SnapshotsClient client,
                                  final SnapshotsClient.DataOrConflict<Snapshot> result,
                                  final int attempt, final SnapshotCallback cb) {
        if (!result.isConflict()) {
            cb.onSnapshot(result.getData());
            return;
        }
        if (attempt >= MAX_SNAPSHOT_RESOLVE_RETRIES) {
            cb.onError(new IOException("Too many snapshot conflicts"));
            return;
        }
        SnapshotsClient.SnapshotConflict conflict = result.getConflict();
        // Keep the server's copy; the JS layer re-checks progress before writing.
        client.resolveConflict(conflict.getConflictId(), conflict.getSnapshot())
            .addOnSuccessListener(next -> handleOpenResult(client, next, attempt + 1, cb))
            .addOnFailureListener(cb::onError);
    }
}
