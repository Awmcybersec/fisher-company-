package com.aifisheries.app.data.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
enum class UserRole {
    @SerialName("fisherman") FISHERMAN,
    @SerialName("supplier") SUPPLIER,
    @SerialName("trader") TRADER,
    @SerialName("buyer") BUYER,
    @SerialName("restaurant_hotel") RESTAURANT_HOTEL,
    @SerialName("admin") ADMIN;

    fun isSeller(): Boolean = this == FISHERMAN || this == SUPPLIER || this == TRADER
    fun label(isSomali: Boolean): String = when (this) {
        FISHERMAN -> if (isSomali) "Kalluumeysato" else "Fisherman"
        SUPPLIER -> if (isSomali) "Bixiye Kalluun" else "Fish Supplier"
        TRADER -> if (isSomali) "Ganacsade" else "Seafood Trader"
        BUYER -> if (isSomali) "Iibsade" else "Buyer"
        RESTAURANT_HOTEL -> if (isSomali) "Makhaayad / Hoteel" else "Restaurant / Hotel"
        ADMIN -> if (isSomali) "Maamule" else "Administrator"
    }
}

@Serializable
enum class CurrencyCode { USD, SOS }

@Serializable
enum class DeliveryOption {
    @SerialName("pickup") PICKUP,
    @SerialName("local_delivery") LOCAL_DELIVERY,
    @SerialName("cold_chain") COLD_CHAIN,
}

@Serializable
enum class OrderStatus {
    @SerialName("pending") PENDING,
    @SerialName("accepted") ACCEPTED,
    @SerialName("rejected") REJECTED,
    @SerialName("awaiting_payment") AWAITING_PAYMENT,
    @SerialName("payment_submitted") PAYMENT_SUBMITTED,
    @SerialName("payment_verified") PAYMENT_VERIFIED,
    @SerialName("processing") PROCESSING,
    @SerialName("ready_for_delivery") READY_FOR_DELIVERY,
    @SerialName("completed") COMPLETED,
    @SerialName("cancelled") CANCELLED,
}

@Serializable
enum class PaymentStatus {
    @SerialName("unpaid") UNPAID,
    @SerialName("payment_submitted") PAYMENT_SUBMITTED,
    @SerialName("under_verification") UNDER_VERIFICATION,
    @SerialName("verified") VERIFIED,
    @SerialName("rejected") REJECTED,
    @SerialName("refunded") REFUNDED,
}

@Serializable
data class UserAccount(
    val id: String,
    val fullName: String,
    val email: String = "",
    val phone: String = "",
    val role: UserRole,
    val businessName: String,
    val location: String,
    val bio: String = "",
    val verified: Boolean = false,
    val accountStatus: String = "active",
    val isDemo: Boolean = false,
)

@Serializable
data class FishListing(
    val id: String,
    val sellerId: String,
    val title: String,
    val species: String,
    val category: String,
    val description: String = "",
    val quantityKg: Double,
    val minOrderQtyKg: Double,
    val pricePerKg: Double,
    val currency: CurrencyCode,
    val deliveryFee: Double = 0.0,
    val location: String,
    val status: String,
    val imageUrl: String,
    val isDemo: Boolean = false,
)

@Serializable
data class OrderRecord(
    val id: String,
    val orderRef: String,
    val listingId: String,
    val buyerId: String,
    val sellerId: String,
    val speciesSnapshot: String,
    val quantityKg: Double,
    val unitPrice: Double,
    val currency: CurrencyCode,
    val subtotal: Double,
    val deliveryFee: Double,
    val totalPayable: Double,
    val deliveryOption: DeliveryOption,
    val status: OrderStatus,
    val paymentStatus: PaymentStatus,
)

@Serializable
data class PaymentRecord(
    val id: String,
    val orderId: String,
    val orderRef: String,
    val buyerId: String,
    val evcSenderPhone: String,
    val txRef: String,
    val amountSent: Double,
    val expectedAmount: Double,
    val currency: CurrencyCode,
    val status: PaymentStatus,
    val adminNote: String = "",
)

@Serializable
data class PaymentAuditLog(
    val id: String,
    val paymentId: String,
    val orderId: String,
    val orderRef: String,
    val txRef: String,
    val adminName: String,
    val prevStatus: PaymentStatus,
    val nextStatus: PaymentStatus,
    val amountSent: Double,
    val expectedAmount: Double,
    val currency: CurrencyCode,
    val note: String,
    val timestamp: String,
)

@Serializable
data class BusinessPaymentSettings(
    val businessName: String = "",
    val evcReceivingNumber: String = "",
    val instructionsEn: String = "",
    val instructionsSo: String = "",
    val sosPerUsdRate: Double = 26000.0,
    val verificationMethod: String = "manual_admin",
)

@Serializable
data class AppSnapshot(
    val users: List<UserAccount> = emptyList(),
    val listings: List<FishListing> = emptyList(),
    val orders: List<OrderRecord> = emptyList(),
    val payments: List<PaymentRecord> = emptyList(),
    val paymentAuditLogs: List<PaymentAuditLog> = emptyList(),
    val businessPaymentSettings: BusinessPaymentSettings = BusinessPaymentSettings(),
)

@Serializable
data class BootstrapStatus(
    val needsAdminClaim: Boolean = false,
    val demoEnabled: Boolean = false,
    val storageDriver: String = "file_atomic",
    val databaseConnected: Boolean = false,
)

@Serializable
data class AuthResponse(
    val ok: Boolean = false,
    val token: String? = null,
    val user: UserAccount? = null,
    val state: AppSnapshot? = null,
    val error: String? = null,
)

@Serializable
data class StateResponse(
    val ok: Boolean = false,
    val user: UserAccount? = null,
    val bootstrap: BootstrapStatus = BootstrapStatus(),
    val state: AppSnapshot = AppSnapshot(),
)

@Serializable
data class LoginRequest(val identifier: String, val password: String)

@Serializable
data class AdminClaimRequest(
    val fullName: String,
    val email: String,
    val phone: String,
    val password: String,
)

@Serializable
data class RegisterRequest(
    val fullName: String,
    val email: String,
    val phone: String,
    val password: String,
    val role: UserRole,
    val businessName: String,
    val location: String,
)

@Serializable
data class CreateOrderRequest(
    val listingId: String,
    val quantityKg: Double,
    val deliveryOption: DeliveryOption,
    val deliveryNote: String = "",
)

// Intentionally ZERO PIN / OTP / password fields!
@Serializable
data class SubmitEvcPaymentRequest(
    val orderId: String,
    val evcSenderPhone: String,
    val txRef: String,
    val amountSent: Double,
    val paidAt: String? = null,
    val receiptImageUrl: String? = null,
)

@Serializable
data class AdminReviewPaymentRequest(
    val decision: PaymentStatus,
    val adminNote: String,
)

@Serializable
data class OrderTransitionRequest(
    val nextStatus: OrderStatus,
    val note: String = "",
)

@Serializable
data class ApiActionResponse(
    val ok: Boolean = false,
    val error: String? = null,
    val state: AppSnapshot? = null,
)

fun calculateOrderTotal(
    pricePerKg: Double,
    quantityKg: Double,
    deliveryFee: Double,
    deliveryOption: DeliveryOption,
): Triple<Double, Double, Double> {
    val subtotal = pricePerKg * quantityKg
    val fee = if (deliveryOption == DeliveryOption.PICKUP) 0.0 else deliveryFee
    return Triple(subtotal, fee, subtotal + fee)
}

fun formatMoney(amount: Double, currency: CurrencyCode): String {
    return if (currency == CurrencyCode.SOS) {
        "${"%,.0f".format(amount)} SOS"
    } else {
        "$${"%,.2f".format(amount)}"
    }
}

