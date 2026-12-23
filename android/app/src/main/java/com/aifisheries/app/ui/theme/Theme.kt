package com.aifisheries.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val DeepOcean = Color(0xFF073B5C)
val OceanBlue = Color(0xFF087EAA)
val FreshTeal = Color(0xFF20B8B0)
val SurfaceMist = Color(0xFFF4F8FA)
val BorderMist = Color(0xFFDCE6EC)
val MutedSlate = Color(0xFF4A6577)
val PureWhite = Color(0xFFFFFFFF)

private val FisheriesColorScheme = lightColorScheme(
    primary = OceanBlue,
    onPrimary = PureWhite,
    primaryContainer = DeepOcean,
    onPrimaryContainer = PureWhite,
    secondary = FreshTeal,
    onSecondary = PureWhite,
    background = SurfaceMist,
    onBackground = DeepOcean,
    surface = PureWhite,
    onSurface = DeepOcean,
    surfaceVariant = SurfaceMist,
    onSurfaceVariant = MutedSlate,
    outline = BorderMist,
)

@Composable
fun AIFisheriesTheme(content: @Composable () -> Unit) {
    // dynamicColor intentionally disabled to preserve the exact AI Fisheries brand palette
    MaterialTheme(
        colorScheme = FisheriesColorScheme,
        content = content,
    )
}
