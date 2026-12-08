plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "uk.scott.freeguide"
    compileSdk = 35
    defaultConfig {
        applicationId = "uk.scott.freeguide"
        minSdk = 22 // Fire OS 5+
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"
    }
    // Fixed debug key so CI builds can update an installed copy (debug-only, not a secret).
    signingConfigs { getByName("debug") { storeFile = file("debug.keystore") } }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}
