import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "app.gravadortela"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.gravadortela"
        minSdk = 29
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"
    }

    // Assinatura opcional: defina GRAVADOR_KEYSTORE, GRAVADOR_KEYSTORE_PASSWORD,
    // GRAVADOR_KEY_ALIAS e GRAVADOR_KEY_PASSWORD para assinar com uma chave própria.
    // Sem elas, o APK de release é assinado com a chave de depuração.
    val ksPath = System.getenv("GRAVADOR_KEYSTORE")
    signingConfigs {
        if (ksPath != null) {
            create("own") {
                storeFile = file(ksPath)
                storePassword = System.getenv("GRAVADOR_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("GRAVADOR_KEY_ALIAS")
                keyPassword = System.getenv("GRAVADOR_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = if (ksPath != null) signingConfigs.getByName("own") else signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin {
    compilerOptions { jvmTarget.set(JvmTarget.JVM_17) }
}
