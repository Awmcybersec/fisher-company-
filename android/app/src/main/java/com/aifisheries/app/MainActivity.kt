package com.aifisheries.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import com.aifisheries.app.data.api.ApiClientFactory
import com.aifisheries.app.data.auth.TokenStore
import com.aifisheries.app.ui.navigation.AppNavGraph
import com.aifisheries.app.ui.theme.AIFisheriesTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val tokenStore = TokenStore(applicationContext)
        val api = ApiClientFactory.create(tokenStore)

        setContent {
            AIFisheriesTheme {
                AppNavGraph(api = api, tokenStore = tokenStore)
            }
        }
    }
}
