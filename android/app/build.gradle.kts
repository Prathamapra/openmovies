plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.openmovies.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.openmovies.app"
        minSdk = 24
        targetSdk = 35
        versionCode = System.getenv("OPENMOVIES_VERSION_CODE")?.toIntOrNull() ?: 2
        versionName = System.getenv("OPENMOVIES_VERSION_NAME")?.takeIf { it.isNotBlank() } ?: "2.0.0"
    }

    buildFeatures {
        buildConfig = true
    }

    signingConfigs {
        val ksPath = System.getenv("OPENMOVIES_KEYSTORE_PATH")
        if (!ksPath.isNullOrBlank()) {
            create("release") {
                storeFile = file(ksPath)
                storePassword = System.getenv("OPENMOVIES_KEYSTORE_PASSWORD") ?: ""
                keyAlias = System.getenv("OPENMOVIES_KEY_ALIAS") ?: ""
                keyPassword = System.getenv("OPENMOVIES_KEY_PASSWORD") ?: ""
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("release")
                ?: signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

base {
    archivesName.set("OpenMovies")
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.recyclerview:recyclerview:1.3.2")
    implementation("androidx.swiperefreshlayout:swiperefreshlayout:1.1.0")
}
