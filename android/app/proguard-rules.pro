# --- mindChess R8 / ProGuard rules ---------------------------------------------
# Capacitor finds plugins and their @PluginMethod methods through reflection,
# so the plugin classes (including our own) and the bridge must not be renamed
# or stripped.

# Keep line numbers so Crashlytics stack traces stay readable (the Crashlytics
# Gradle plugin uploads the R8 mapping file to de-obfuscate them).
-keepattributes SourceFile,LineNumberTable,*Annotation*,Signature,InnerClasses,EnclosingMethod
-renamesourcefileattribute SourceFile

# Our own app classes: MainActivity, LocalNotifPlugin, PlayGamesPlugin, receivers.
-keep class io.mindchess.app.** { *; }

# Capacitor core + plugins
-keep class com.getcapacitor.** { *; }
-dontwarn com.getcapacitor.**
-keep @com.getcapacitor.annotation.CapacitorPlugin public class * {
    @com.getcapacitor.annotation.PermissionCallback <methods>;
    @com.getcapacitor.annotation.ActivityCallback <methods>;
    @com.getcapacitor.PluginMethod public <methods>;
}

# JavaScript bridge methods called from the WebView
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Cordova compatibility layer (capacitor-cordova-android-plugins)
-keep class org.apache.cordova.** { *; }
-dontwarn org.apache.cordova.**

# RevenueCat Purchases (Capacitor plugin + SDK)
-keep class com.revenuecat.** { *; }
-dontwarn com.revenuecat.**
