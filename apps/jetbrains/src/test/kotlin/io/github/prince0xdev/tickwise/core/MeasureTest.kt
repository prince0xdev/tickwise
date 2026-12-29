package io.github.prince0xdev.tickwise.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.nio.file.Files
import java.time.ZoneId

class MeasureTest {
    @get:Rule val folder = TemporaryFolder()
    private val activity = Activity("/w/app/src/a.ts", "src/a.ts", "app", "main", "TypeScript", "coding", "poste", "IntelliJ IDEA", 10, 3, 4, false)
    private fun change(text: String, startLine: Int = 0, removed: Int = 0) = Change(text, removed, startLine)

    @Test fun `compte une seule fois une ligne tapee`() {
        val lines = LineCounter()
        "const".forEach { lines.add("a", listOf(change("$it", 4))) }
        lines.add("a", listOf(change("\n    ", 4)))
        assertEquals(LineCount(2, 0), lines.take("a"))
        assertEquals(LineCount(0, 0), lines.take("a"))
    }

    @Test fun `classe en inconnu un collage, une grosse insertion et une reecriture externe`() {
        val lines = LineCounter()
        lines.add("a", listOf(change("if (a) {\n  b();\n}", 2)))
        lines.add("b", listOf(change("return total + taxes;", 2)))
        lines.add("c", listOf(change("x", 2)), external = true)
        assertEquals(listOf(LineCount(0, 3), LineCount(0, 1), LineCount(0, 1)), listOf("a", "b", "c").map(lines::take))
    }

    @Test fun `ignore l annulation, accepte les curseurs multiples, pas une mise en forme`() {
        val lines = LineCounter()
        lines.add("a", listOf(change("x", 1)), undo = true)
        lines.add("b", listOf(change("x", 1), change("x", 5)))
        lines.add("c", listOf(change("x", 1), change("  ", 5)))
        assertEquals(listOf(LineCount(0, 0), LineCount(2, 0), LineCount(0, 2)), listOf("a", "b", "c").map(lines::take))
    }

    @Test fun `part au changement de fichier, a l enregistrement ou apres 2 minutes`() {
        val tracker = Tracker()
        assertTrue(tracker.isDue("a", false, 0.0))
        tracker.record(activity.copy(path = "a"), LineCount(1, 0), 0.0)
        assertFalse(tracker.isDue("a", false, 119.0))
        assertTrue(tracker.isDue("a", false, 120.0) && tracker.isDue("b", false, 1.0) && tracker.isDue("a", true, 1.0))
        tracker.reset()
        assertTrue(tracker.isDue("a", false, 1.0))
    }

    @Test fun `n envoie ni chemin complet ni ligne attribuee a l IA`() {
        val beat = GSON.toJson(Tracker().record(activity, LineCount(2, 5), 1000.0).beat)
        assertTrue(beat.contains("\"human_lines_changed\":2,\"unknown_lines_changed\":5"))
        assertFalse(beat.contains("ai_lines") || beat.contains("/w/app"))
    }

    @Test fun `devine la categorie et le langage`() {
        assertEquals("debugging", categoryOf("src/a.ts", true))
        assertEquals("writing_tests", categoryOf("tests/Feature/LoginTest.php", false))
        for (name in listOf("test_api.py", "pkg/conftest.py", "UserServiceTest.java", "FooTest.kt", "UserTests.cs", "login.cy.ts")) assertEquals(name, "writing_tests", categoryOf(name, false))
        for (name in listOf("src/latest.ts", "latest.php", "contest.py")) assertEquals(name, "coding", categoryOf(name, false))
        assertEquals("writing_docs", categoryOf("README.md", false))
        assertEquals(listOf("TypeScript", "Blade", "PHP", "Haskell", null), listOf(languageOf("a.TSX", "x"), languageOf("v/a.blade.php", null), languageOf("a.php", null), languageOf("a.hs", "Haskell"), languageOf("a", "")))
    }

    @Test fun `lit la branche d un depot et d un worktree`() {
        val root = folder.root.toPath()
        Files.createDirectories(root.resolve("app/.git/worktrees/w")); Files.createDirectories(root.resolve("app/src/deep")); Files.createDirectories(root.resolve("w"))
        Files.writeString(root.resolve("app/.git/HEAD"), "ref: refs/heads/feat/file\n")
        Files.writeString(root.resolve("app/.git/worktrees/w/HEAD"), "3b18e512dba79e4c8300dd08aeb37f8e728b8dad\n")
        Files.writeString(root.resolve("w/.git"), "gitdir: ${root.resolve("app/.git/worktrees/w")}\n")
        assertEquals(GitInfo(root.resolve("app"), "feat/file"), findGit(root.resolve("app/src/deep")))
        assertEquals(GitInfo(root.resolve("w"), null), findGit(root.resolve("w")))
    }

    @Test fun `rend les chemins relatifs, Windows compris`() {
        assertEquals("src/a.ts", relativeEntity("C:\\Users\\ada\\app\\src\\a.ts", "C:\\Users\\ada\\app"))
        assertEquals("notes.md", relativeEntity("/home/ada/notes.md", "/home/ada/app"))
        assertEquals("x.ts", relativeEntity("/home/ada/app2/x.ts", "/home/ada/app"))
    }

    @Test fun `calcule le temps comme le serveur`() {
        assertEquals(1000.0, secondsOf(listOf(1000.0, 0.0, 5000.0, 100.0 + 0)) , 0.0)
        assertEquals("2027-02-10", dayOf(1802214000.0, ZoneId.of("Europe/Paris")).toString())
    }

    @Test fun `masque avant l envoi`() {
        val entry = Tracker().record(activity, LineCount(0, 0), 0.0)
        val hidden = mask(entry, Privacy(hideFiles = true, hideBranches = true, hideProjects = true))!!
        assertEquals(listOf("masqué.ts", null, "Projet masqué"), listOf(hidden.entity, hidden.branch, hidden.project))
        assertEquals("a.ts", mask(entry, Privacy(hideFolders = true))!!.entity)
        assertNull(mask(entry, Privacy(exclude = listOf("^/W/app"))))
        assertEquals("src/a.ts", mask(entry, Privacy(exclude = listOf("app"), include = listOf("a\\.ts$")))!!.entity)
    }

    @Test(expected = UnreadableRule::class) fun `une exclusion illisible bloque au lieu de laisser passer`() { mask(Tracker().record(activity, LineCount(0, 0), 0.0), Privacy(exclude = listOf("*.env"))) }
}
