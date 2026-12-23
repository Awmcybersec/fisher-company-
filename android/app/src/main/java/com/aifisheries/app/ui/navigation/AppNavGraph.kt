package com.aifisheries.app.ui.navigation

import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.aifisheries.app.data.api.FisheriesApi
import com.aifisheries.app.data.auth.TokenStore
import com.aifisheries.app.data.model.AppSnapshot
import com.aifisheries.app.data.model.AdminClaimRequest
import com.aifisheries.app.data.model.LoginRequest
import com.aifisheries.app.data.model.RegisterRequest
import com.aifisheries.app.data.model.UserAccount
import com.aifisheries.app.data.model.UserRole
import com.aifisheries.app.ui.screens.AdminVerificationScreen
import com.aifisheries.app.ui.screens.LoginScreen
import com.aifisheries.app.ui.screens.AdminSetupScreen
import com.aifisheries.app.ui.screens.MarketplaceScreen
import com.aifisheries.app.ui.screens.OrdersScreen
import com.aifisheries.app.ui.screens.ProductDetailScreen
import com.aifisheries.app.ui.screens.RegisterScreen
import com.aifisheries.app.ui.screens.SplashScreen
import com.aifisheries.app.ui.screens.SubmitEvcPaymentScreen
import kotlinx.coroutines.launch

@Composable
fun AppNavGraph(api: FisheriesApi, tokenStore: TokenStore) {
    val navController = rememberNavController()
    val scope = rememberCoroutineScope()

    var isSomali by remember { mutableStateOf(true) } // Somali default
    var currentUser by remember { mutableStateOf<UserAccount?>(null) }
    var snapshot by remember { mutableStateOf(AppSnapshot()) }
    var errorMsg by remember { mutableStateOf("") }
    var needsAdminClaim by remember { mutableStateOf(false) }

    fun refreshState(onDone: (() -> Unit)? = null) {
        scope.launch {
            runCatching { api.getState() }
                .onSuccess { res ->
                    if (res.ok) {
                        currentUser = res.user
                        snapshot = res.state
                        needsAdminClaim = res.bootstrap.needsAdminClaim
                    }
                    onDone?.invoke()
                }
                .onFailure { err ->
                    errorMsg = err.message ?: "Network error"
                    onDone?.invoke()
                }
        }
    }

    LaunchedEffect(Unit) {
        refreshState {
            val dest = if (currentUser != null) "marketplace" else if (needsAdminClaim) "admin_setup" else "login"
            navController.navigate(dest) {
                popUpTo("splash") { inclusive = true }
            }
        }
    }

    Scaffold { padding ->
        NavHost(
            navController = navController,
            startDestination = "splash",
            modifier = Modifier.padding(padding),
        ) {
            composable("splash") {
                SplashScreen(isSomali = isSomali)
            }
            composable("login") {
                LoginScreen(
                    isSomali = isSomali,
                    errorMsg = errorMsg,
                    onToggleLanguage = { isSomali = !isSomali },
                    onLogin = { id, pass ->
                        errorMsg = ""
                        scope.launch {
                            runCatching { api.login(LoginRequest(id, pass)) }
                                .onSuccess { res ->
                                    if (res.ok && res.token != null && res.user != null) {
                                        tokenStore.saveToken(res.token)
                                        currentUser = res.user
                                        res.state?.let { snapshot = it }
                                        val next = if (res.user.role == UserRole.ADMIN) "admin_verify" else "marketplace"
                                        navController.navigate(next) { popUpTo("login") { inclusive = true } }
                                    } else {
                                        errorMsg = res.error ?: "Invalid credentials"
                                    }
                                }
                                .onFailure { errorMsg = it.message ?: "Unable to sign in" }
                        }
                    },
                    onGoRegister = {
                        errorMsg = ""
                        navController.navigate("register")
                    },
                )
            }
            composable("admin_setup") {
                AdminSetupScreen(
                    isSomali = isSomali,
                    errorMsg = errorMsg,
                    onBack = { navController.navigate("login") },
                    onClaim = { req ->
                        errorMsg = ""
                        scope.launch {
                            runCatching { api.claimAdmin(req) }
                                .onSuccess { res ->
                                    if (res.ok && res.token != null && res.user != null) {
                                        tokenStore.saveToken(res.token)
                                        currentUser = res.user
                                        needsAdminClaim = false
                                        res.state?.let { snapshot = it }
                                        navController.navigate("admin_verify") {
                                            popUpTo("admin_setup") { inclusive = true }
                                        }
                                    } else {
                                        errorMsg = res.error ?: "Admin setup failed"
                                    }
                                }
                                .onFailure {
                                    errorMsg = it.message ?: "Unable to create Admin account"
                                }
                        }
                    },
                )
            }
            composable("register") {
                RegisterScreen(
                    isSomali = isSomali,
                    errorMsg = errorMsg,
                    onBack = { navController.popBackStack() },
                    onRegister = { req: RegisterRequest ->
                        errorMsg = ""
                        scope.launch {
                            runCatching { api.register(req) }
                                .onSuccess { res ->
                                    if (res.ok && res.token != null && res.user != null) {
                                        tokenStore.saveToken(res.token)
                                        currentUser = res.user
                                        res.state?.let { snapshot = it }
                                        navController.navigate("marketplace") { popUpTo("login") { inclusive = true } }
                                    } else {
                                        errorMsg = res.error ?: "Registration failed"
                                    }
                                }
                                .onFailure { errorMsg = it.message ?: "Registration failed" }
                        }
                    },
                )
            }
            composable("marketplace") {
                MarketplaceScreen(
                    isSomali = isSomali,
                    currentUser = currentUser,
                    listings = snapshot.listings,
                    onToggleLanguage = { isSomali = !isSomali },
                    onOpenListing = { id -> navController.navigate("product/$id") },
                    onOpenOrders = { navController.navigate("orders") },
                    onOpenAdminVerify = { navController.navigate("admin_verify") },
                    onLogout = {
                        tokenStore.clearToken()
                        currentUser = null
                        snapshot = AppSnapshot()
                        navController.navigate("login") { popUpTo(0) { inclusive = true } }
                    },
                )
            }
            composable("product/{id}") { entry ->
                val id = entry.arguments?.getString("id") ?: ""
                val listing = snapshot.listings.find { it.id == id }
                ProductDetailScreen(
                    isSomali = isSomali,
                    listing = listing,
                    api = api,
                    onBack = { navController.popBackStack() },
                    onOrderCreated = { nextState ->
                        snapshot = nextState
                        navController.navigate("orders")
                    },
                )
            }
            composable("orders") {
                OrdersScreen(
                    isSomali = isSomali,
                    currentUser = currentUser,
                    orders = snapshot.orders,
                    api = api,
                    onBack = { navController.popBackStack() },
                    onSubmitPayment = { orderId -> navController.navigate("evc_submit/$orderId") },
                    onStateUpdated = { nextState -> snapshot = nextState },
                )
            }
            composable("evc_submit/{orderId}") { entry ->
                val orderId = entry.arguments?.getString("orderId") ?: ""
                val order = snapshot.orders.find { it.id == orderId }
                SubmitEvcPaymentScreen(
                    isSomali = isSomali,
                    order = order,
                    settings = snapshot.businessPaymentSettings,
                    api = api,
                    onBack = { navController.popBackStack() },
                    onSubmitted = { nextState ->
                        snapshot = nextState
                        navController.popBackStack()
                    },
                )
            }
            composable("admin_verify") {
                AdminVerificationScreen(
                    isSomali = isSomali,
                    currentUser = currentUser,
                    payments = snapshot.payments,
                    auditLogs = snapshot.paymentAuditLogs,
                    api = api,
                    onBack = { navController.navigate("marketplace") },
                    onStateUpdated = { nextState -> snapshot = nextState },
                )
            }
        }
    }
}

