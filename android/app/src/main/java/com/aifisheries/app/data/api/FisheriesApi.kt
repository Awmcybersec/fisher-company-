package com.aifisheries.app.data.api

import com.aifisheries.app.BuildConfig
import com.aifisheries.app.data.auth.TokenStore
import com.aifisheries.app.data.model.AdminReviewPaymentRequest
import com.aifisheries.app.data.model.AdminClaimRequest
import com.aifisheries.app.data.model.ApiActionResponse
import com.aifisheries.app.data.model.AuthResponse
import com.aifisheries.app.data.model.CreateOrderRequest
import com.aifisheries.app.data.model.LoginRequest
import com.aifisheries.app.data.model.OrderTransitionRequest
import com.aifisheries.app.data.model.RegisterRequest
import com.aifisheries.app.data.model.StateResponse
import com.aifisheries.app.data.model.SubmitEvcPaymentRequest
import com.jakewharton.retrofit2.converter.kotlinx.serialization.asConverterFactory
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import retrofit2.Retrofit
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path
import java.util.concurrent.TimeUnit

interface FisheriesApi {
    @GET("api/state")
    suspend fun getState(): StateResponse

    @POST("api/auth/login")
    suspend fun login(@Body body: LoginRequest): AuthResponse

    @POST("api/auth/admin-claim")
    suspend fun claimAdmin(@Body body: AdminClaimRequest): AuthResponse

    @POST("api/auth/register")
    suspend fun register(@Body body: RegisterRequest): AuthResponse

    @POST("api/auth/logout")
    suspend fun logout(): ApiActionResponse

    @POST("api/orders")
    suspend fun createOrder(@Body body: CreateOrderRequest): ApiActionResponse

    @POST("api/orders/{id}/transition")
    suspend fun transitionOrder(
        @Path("id") orderId: String,
        @Body body: OrderTransitionRequest,
    ): ApiActionResponse

    @POST("api/payments/submit")
    suspend fun submitEvcPayment(@Body body: SubmitEvcPaymentRequest): ApiActionResponse

    @POST("api/admin/payments/{id}/review")
    suspend fun adminReviewPayment(
        @Path("id") paymentId: String,
        @Body body: AdminReviewPaymentRequest,
    ): ApiActionResponse
}

object ApiClientFactory {
    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    fun create(tokenStore: TokenStore): FisheriesApi {
        val okHttp = OkHttpClient.Builder()
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(25, TimeUnit.SECONDS)
            .addInterceptor { chain ->
                val token = tokenStore.getToken()
                val req = if (!token.isNullOrBlank()) {
                    chain.request().newBuilder()
                        .header("Authorization", "Bearer $token")
                        .build()
                } else {
                    chain.request()
                }
                chain.proceed(req)
            }
            .build()

        return Retrofit.Builder()
            .baseUrl(BuildConfig.API_BASE_URL)
            .client(okHttp)
            .addConverterFactory(json.asConverterFactory("application/json".toMediaType()))
            .build()
            .create(FisheriesApi::class.java)
    }
}

