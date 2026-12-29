import org.jetbrains.intellij.platform.gradle.IntelliJPlatformType
import org.jetbrains.intellij.platform.gradle.TestFrameworkType
import org.jetbrains.kotlin.gradle.dsl.JvmDefaultMode
import org.jetbrains.kotlin.gradle.dsl.KotlinVersion

plugins {
    kotlin("jvm") version "2.2.20"
    id("org.jetbrains.intellij.platform") version "2.20.1"
}

repositories {
    mavenCentral()
    intellijPlatform { defaultRepositories() }
}

dependencies {
    intellijPlatform {
        intellijIdeaCommunity("2024.3.6")
        testFramework(TestFrameworkType.Platform)
        pluginVerifier()
    }
    // Any library added here is shipped: add its license to THIRD_PARTY_NOTICES.txt.
    implementation("org.tomlj:tomlj:1.1.1") { exclude(group = "org.checkerframework") }
    testImplementation("junit:junit:4.13.2")
}

kotlin {
    jvmToolchain(21)
    // The version in the oldest supported IDE.
    compilerOptions { jvmDefault = JvmDefaultMode.NO_COMPATIBILITY; apiVersion = KotlinVersion.KOTLIN_2_0; languageVersion = KotlinVersion.KOTLIN_2_0 }
}

intellijPlatform {
    buildSearchableOptions = false
    instrumentCode = false
    pluginConfiguration { ideaVersion { sinceBuild = "243"; untilBuild = provider { null } } }
    // The oldest supported IDE and a recent one. Raise them at each release.
    pluginVerification { ides { create(IntelliJPlatformType.IntellijIdeaCommunity, "2024.3.6"); create(IntelliJPlatformType.IntellijIdea, "2026.3.2") } }
}

// The widgets' page is the VS Code extension's, built by `pnpm build:jetbrains`.
val page = layout.projectDirectory.dir("../vscode/dist")
tasks.processResources {
    val version = project.version.toString()
    inputs.property("version", version)
    filesMatching("META-INF/tickwise-version.txt") { expand("version" to version) }
    from(page) { include("webview.js", "webview.css"); into("webview") }
    from(files("LICENSE", "THIRD_PARTY_NOTICES.txt")) { into("META-INF") }
    doFirst { check(page.file("webview.js").asFile.exists()) { "Run \"pnpm build:jetbrains\" from the repository root: it builds the widgets' page first." } }
}

// Already in the IDE that runs the tests.
configurations.matching { it.name.startsWith("intellijPlatformTest") }.configureEach { exclude(group = "com.jetbrains", module = "jbr-api") }

// `./gradlew runIde` opens a trial IDE with the plugin.
tasks.runIde { jvmArgs("-Didea.trust.all.projects=true", "-Dide.show.tips.on.startup.default.value=false") }
