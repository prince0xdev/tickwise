package io.github.prince0xdev.tickwise.core

import java.util.Locale

/** As in the other parts, the English text in the code is the key. A test rejects missing translations. */
object Texts {
    @Volatile var english: Boolean = Locale.getDefault().language != "fr"
    val locale: Locale get() = if (english) Locale.UK else Locale.FRANCE
    val code: String get() = if (english) "en" else "fr"
}

fun t(text: String, vararg values: Any?): String {
    val sentence = if (Texts.english) text else FRENCH[text] ?: text
    return Regex("""\{(\d+)}""").replace(sentence) { hole -> hole.groupValues[1].toInt().let { if (it < values.size) values[it]?.toString().orEmpty() else hole.value } }
}
